package chat

import (
	"context"
	"html"
	"slices"
	"strings"
	"time"
	"uuid"

	"github.com/microcosm-cc/bluemonday"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/gemini"
	"app/models"
)

type object = map[string]any

func tool(name, description string, properties object, required ...string) gemini.Tool {
	return gemini.Tool{
		Type:        "function",
		Name:        name,
		Description: description,
		Parameters:  object{"type": "object", "properties": properties, "required": append([]string{}, required...)},
	}
}

var tools = []gemini.Tool{
	tool("search_issues", "Lists issues, most recently updated first. Sub-issues are not listed. All filters are optional.", object{
		"query":        object{"type": "string", "description": "Text in the issue key or title"},
		"assignedToMe": object{"type": "boolean"},
		"state":        object{"type": "string", "enum": []string{"open", "backlog", "in_progress", "done", "cancelled"}},
		"overdue":      object{"type": "boolean"},
	}),
	tool("get_issue", "Reads one issue with its description and comments.", object{
		"issueKey": object{"type": "string", "description": "For example ENG-12"},
	}, "issueKey"),
	tool("list_projects", "Lists the workspace's projects.", object{}),
	tool("list_teams", "Lists the teams the user can see.", object{}),
}

type toolbox struct {
	workspace  models.Workspace
	user       *models.User
	role       models.WorkspaceRole
	visibility models.Visibility
}

// run takes arguments that nothing has validated.
func (t toolbox) run(ctx context.Context, name string, args object) (any, error) {
	text := func(key string) string {
		value, _ := args[key].(string)

		return strings.TrimSpace(value)
	}

	switch name {
	case "search_issues":
		return t.searchIssues(ctx, text("query"), text("state"), args["assignedToMe"] == true, args["overdue"] == true)
	case "get_issue":
		return t.issue(ctx, strings.ToUpper(text("issueKey")))
	case "list_projects":
		return t.projects(ctx)
	case "list_teams":
		return t.teams(ctx)
	}

	return object{"error": "Unknown tool"}, nil
}

func day(date *time.Time) string {
	if date == nil {
		return ""
	}

	return date.Format(time.DateOnly)
}

func plain(markup string) string {
	text := html.UnescapeString(bluemonday.StrictPolicy().AddSpaceWhenStrippingTag(true).Sanitize(markup))
	if runes := []rune(text); len(runes) > 2000 {
		text = string(runes[:2000]) + "…"
	}

	return angles.Replace(text)
}

var stateTypes = map[string][]models.StatusType{
	"open":        {models.StatusBacklog, models.StatusInProgress},
	"backlog":     {models.StatusBacklog},
	"in_progress": {models.StatusInProgress},
	"done":        {models.StatusDone},
	"cancelled":   {models.StatusCancelled, models.StatusDuplicate},
}

func (t toolbox) searchIssues(ctx context.Context, term, state string, mine, overdue bool) (any, error) {
	search := models.IssueSearch{WorkspaceID: t.workspace.ID, Visibility: t.visibility, Term: term}
	if mine {
		search.AssigneeID = &t.user.ID
	}
	if overdue {
		search.Filters = append(search.Filters, models.IssueFilter{Field: "dueDate", Values: []string{"date:overdue"}})
		if state == "" {
			state = "open"
		}
	}
	if types, ok := stateTypes[state]; ok {
		statuses, err := model.Related[models.Status](&t.workspace, "statuses").Get(ctx)
		if err != nil {
			return nil, err
		}
		// A filter without values is ignored, so one that matches nothing
		// stands in for a workspace that has no status of the type.
		ids := []string{uuid.Nil().String()}
		for _, status := range statuses {
			if slices.Contains(types, status.StatusType) {
				ids = append(ids, status.ID.String())
			}
		}
		search.Filters = append(search.Filters, models.IssueFilter{Field: "status", Values: ids})
	}

	list, err := search.List(ctx, models.IssuePage{Sort: "updated", Descending: true, Limit: 30})
	if err != nil {
		return nil, err
	}

	issues := make([]models.Issue, len(list.Items))
	for i, item := range list.Items {
		issues[i] = item.Issue
	}
	described, err := t.describe(ctx, issues)
	if err != nil {
		return nil, err
	}

	return object{"issues": described, "more": list.NextCursor != nil}, nil
}

func (t toolbox) describe(ctx context.Context, issues []models.Issue) ([]object, error) {
	statuses, err := model.Related[models.Status](&t.workspace, "statuses").Get(ctx)
	if err != nil {
		return nil, err
	}
	priorities, err := model.Related[models.PriorityLevel](&t.workspace, "priority_levels").Get(ctx)
	if err != nil {
		return nil, err
	}
	assignees := make([]*uuid.UUID, len(issues))
	for i, issue := range issues {
		assignees[i] = issue.AssigneeID
	}
	nameOf, err := models.Authors(ctx, assignees)
	if err != nil {
		return nil, err
	}

	statusNames := map[uuid.UUID]string{}
	for _, status := range statuses {
		statusNames[status.ID] = status.Name
	}
	priorityNames := map[uuid.UUID]string{}
	for _, priority := range priorities {
		priorityNames[priority.ID] = priority.Name
	}

	described := make([]object, len(issues))
	for i, issue := range issues {
		described[i] = object{
			"key":     issue.IssueKey,
			"title":   angles.Replace(issue.Title),
			"status":  statusNames[issue.StatusID],
			"dueDate": day(issue.DueDate),
		}
		if issue.PriorityLevelID != nil {
			described[i]["priority"] = priorityNames[*issue.PriorityLevelID]
		}
		if issue.AssigneeID != nil {
			author := nameOf(issue.AssigneeID)
			described[i]["assignee"] = author.FirstName + " " + author.LastName
		}
	}

	return described, nil
}

func (t toolbox) issue(ctx context.Context, key string) (any, error) {
	query := t.visibility.Scope(db.Table("issues").
		WhereEq("issues.workspace_id", t.workspace.ID).
		WhereRaw("upper(issues.issue_key) = ?", key))
	ids, err := query.Select("issues.id").Get[struct{ ID uuid.UUID }](ctx)
	if err != nil {
		return nil, err
	}
	if len(ids) == 0 {
		return object{"error": "No issue with that key is visible to this user"}, nil
	}

	issue, err := model.Query[models.Issue]().WhereEq("id", ids[0].ID).First(ctx)
	if err != nil {
		return nil, err
	}
	described, err := t.describe(ctx, []models.Issue{issue})
	if err != nil {
		return nil, err
	}

	records, err := model.Query[models.Comment]().
		WhereEq("issue_id", issue.ID).OrderByDesc("created_at").Limit(20).Get(ctx)
	if err != nil {
		return nil, err
	}
	slices.Reverse(records)
	authors := make([]*uuid.UUID, len(records))
	for i, record := range records {
		authors[i] = record.CreatedByID
	}
	authorOf, err := models.Authors(ctx, authors)
	if err != nil {
		return nil, err
	}
	comments := make([]object, len(records))
	for i, record := range records {
		author := authorOf(record.CreatedByID)
		comments[i] = object{
			"author": author.FirstName + " " + author.LastName,
			"date":   day(&record.CreatedAt),
			"text":   plain(record.Content),
		}
	}

	if issue.MilestoneID != nil {
		milestone, err := model.Query[models.ProjectMilestone]().Find(ctx, *issue.MilestoneID)
		if err != nil {
			return nil, err
		}
		described[0]["milestone"] = angles.Replace(milestone.Name)
	}
	fields, err := t.customFields(ctx, issue)
	if err != nil {
		return nil, err
	}
	if len(fields) > 0 {
		described[0]["customFields"] = fields
	}

	described[0]["description"] = plain(issue.Description)
	described[0]["latestComments"] = comments

	return described[0], nil
}

// customFields are the issue's own, by the names the workspace gave them.
func (t toolbox) customFields(ctx context.Context, issue models.Issue) (object, error) {
	details, err := issue.Describe(ctx, t.visibility)
	if err != nil || len(details.CustomFields) == 0 {
		return nil, err
	}
	fields, err := t.workspace.FieldsWithOptions(ctx)
	if err != nil {
		return nil, err
	}

	named := object{}
	for _, field := range fields {
		value, ok := details.CustomFields[field.ID]
		if !ok {
			continue
		}
		for _, option := range field.Options {
			if option.ID.String() == value {
				value = option.Name
			}
		}
		named[angles.Replace(field.Name)] = angles.Replace(value)
	}

	return named, nil
}

func (t toolbox) projects(ctx context.Context) (any, error) {
	projects, err := model.Related[models.Project](&t.workspace, "projects").OrderBy("created_at").Limit(100).Get(ctx)
	if err != nil {
		return nil, err
	}
	if err := models.WithLatestUpdates(ctx, projects); err != nil {
		return nil, err
	}
	ids := make([]uuid.UUID, len(projects))
	for i, project := range projects {
		ids[i] = project.ID
	}
	records, err := models.MilestonesOf(ctx, ids)
	if err != nil {
		return nil, err
	}
	milestones := map[uuid.UUID][]object{}
	for _, record := range records {
		milestones[record.ProjectID] = append(milestones[record.ProjectID], object{
			"name": angles.Replace(record.Name), "dueDate": day(record.DueDate),
		})
	}

	described := make([]object, len(projects))
	for i, project := range projects {
		described[i] = object{
			"name":        angles.Replace(project.Name),
			"description": plain(project.Description),
			"startDate":   day(project.StartDate),
			"dueDate":     day(project.DueDate),
		}
		if latest := project.LatestUpdate; latest != nil {
			described[i]["health"] = latest.Health
			described[i]["healthAsOf"] = day(&latest.CreatedAt)
		}
		if named := milestones[project.ID]; len(named) > 0 {
			described[i]["milestones"] = named
		}
	}

	return object{"projects": described}, nil
}

func (t toolbox) teams(ctx context.Context) (any, error) {
	teams, err := t.workspace.TeamsFor(ctx, t.user, t.role)
	if err != nil {
		return nil, err
	}

	described := make([]object, len(teams))
	for i, team := range teams {
		described[i] = object{"name": team.Name, "code": team.TeamCode}
	}

	return object{"teams": described}, nil
}
