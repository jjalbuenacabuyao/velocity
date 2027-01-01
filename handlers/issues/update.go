package issues

import (
	"context"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"time"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/broadcast"
	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/events"
	"app/handlers/access"
	"app/models"
	"app/policies"
)

// UpdateIssue changes only the fields the request sends. A null clears the
// fields that may be empty.
type UpdateIssue struct {
	Title           validation.Sometimes[string]      `json:"title"`
	Description     validation.Sometimes[*string]     `json:"description"`
	Order           validation.Sometimes[string]      `json:"order"`
	StatusID        validation.Sometimes[uuid.UUID]   `json:"statusId"`
	TeamID          validation.Sometimes[uuid.UUID]   `json:"teamId"`
	StartDate       validation.Sometimes[*string]     `json:"startDate"`
	DueDate         validation.Sometimes[*string]     `json:"dueDate"`
	AssigneeID      validation.Sometimes[*uuid.UUID]  `json:"assigneeId"`
	PriorityLevelID validation.Sometimes[*uuid.UUID]  `json:"priorityLevelId"`
	ProjectID       validation.Sometimes[*uuid.UUID]  `json:"projectId"`
	MilestoneID     validation.Sometimes[*uuid.UUID]  `json:"milestoneId"`
	SprintID        validation.Sometimes[*uuid.UUID]  `json:"sprintId"`
	StoryPoints     validation.Sometimes[*int]        `json:"storyPoints"`
	DonePercentage  validation.Sometimes[*int]        `json:"donePercentage"`
	TagIDs          validation.Sometimes[[]uuid.UUID] `json:"tagIds"`

	// CustomFields holds only the fields to change.
	CustomFields validation.Sometimes[map[string]*string] `json:"customFields"`
}

func (f *UpdateIssue) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Order, rule.Required, rule.Max(255)),
		rule.Field(&f.TagIDs, rule.Max(100)),
		rule.Field(&f.CustomFields, rule.Max(models.MaxCustomFields)),
	)
}

func Update(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.EditIssue)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateIssue]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		// Read it again now that nothing else can change it.
		issue, err = model.Related[models.Issue](&workspace, "issues").Find(ctx, issue.ID)
		if err != nil {
			return err
		}
		if err := auth.Authorize(ctx, policies.EditIssue(&workspace, &issue)); err != nil {
			return err
		}

		return Apply(ctx, &workspace, &issue, user, form)
	})
	if db.IsNotFound(err) {
		return web.Abort(http.StatusNotFound)
	}
	if err != nil {
		return web.Fail(err)
	}

	visibility, err := workspace.VisibilityOf(r, user)
	if err != nil {
		return web.Fail(err)
	}
	described, err := issue.Describe(r, visibility)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described)
}

// Apply makes the changes the form sends, records and tells of them. Call it
// inside a transaction, with the workspace locked and the user's right to edit
// the issue checked.
func Apply(ctx context.Context, workspace *models.Workspace, issue *models.Issue, user *models.User, form UpdateIssue) error {
	values := db.Values{}
	var changes []models.Change
	change := func(field models.ActivityField, format string, args ...any) {
		changes = append(changes, models.Change{Field: field, Message: fmt.Sprintf(format, args...)})
	}

	team, err := teamIn(ctx, workspace, issue.TeamID)
	if err != nil {
		return err
	}
	moved := false
	var fromTeamID *uuid.UUID
	if teamID, ok := form.TeamID.Get(); ok && teamID != issue.TeamID {
		next, err := teamIn(ctx, workspace, teamID)
		if err != nil {
			return err
		}
		// Moving an issue takes it off one team and puts it on another, so
		// the user must belong to both.
		for _, side := range []*models.Team{&team, &next} {
			if err := auth.Authorize(ctx, policies.JoinTeamIssues(workspace, side)); err != nil {
				return err
			}
		}
		// A copy: the issue's own field takes the new team when it is saved.
		from := issue.TeamID
		fromTeamID = &from
		team, moved = next, true
		values["team_id"] = team.ID
		change(models.ActivityTeam, "moved to team %q", team.Name)
	}

	if title, ok := form.Title.Get(); ok {
		values["title"] = title
		if title != issue.Title {
			change(models.ActivityTitle, "changed title to %q", title)
		}
	}

	if description, ok := form.Description.Get(); ok {
		clean := ""
		if description != nil {
			clean = models.SanitizeRichText(*description)
		}
		values["description"] = clean
		if clean != issue.Description {
			change(models.ActivityDescription, "updated description")
		}
	}

	if order, ok := form.Order.Get(); ok {
		values["sort_order"] = order
	}

	if statusID, ok := form.StatusID.Get(); ok {
		status, err := statusIn(ctx, workspace, statusID)
		if err != nil {
			return err
		}
		values["status_id"] = status.ID
		if status.ID != issue.StatusID {
			change(models.ActivityStatus, "changed status to %s", status.Name)
		}
		if issue.DuplicateOfID != nil && status.StatusType != models.StatusDuplicate {
			values["duplicate_of_id"] = nil
			change(models.ActivityDependency, "removed the link to the original")
		}
	}

	var newAssignee *uuid.UUID
	if assigneeID, ok := form.AssigneeID.Get(); ok && !same(assigneeID, issue.AssigneeID) {
		if assigneeID == nil {
			change(models.ActivityAssignee, "removed assignee")
		} else {
			assignee, err := assigneeIn(ctx, workspace, *assigneeID)
			if err != nil {
				return err
			}
			verb := "changed assignee to"
			if issue.AssigneeID == nil {
				verb = "assigned to"
			}
			change(models.ActivityAssignee, "%s %s %s", verb, assignee.FirstName, assignee.LastName)
			newAssignee = &assignee.ID
		}
		values["assignee_id"] = assigneeID
	}

	if priorityID, ok := form.PriorityLevelID.Get(); ok && !same(priorityID, issue.PriorityLevelID) {
		if priorityID == nil {
			change(models.ActivityPriority, "removed priority")
		} else {
			priority, err := priorityIn(ctx, workspace, *priorityID)
			if err != nil {
				return err
			}
			change(models.ActivityPriority, "changed priority to %s", priority.Name)
		}
		values["priority_level_id"] = priorityID
	}

	// An issue's project and sprint are its team's, so a move leaves the old
	// ones behind unless new ones are sent with it.
	projectID, projectSent := form.ProjectID.Get()
	if moved && (!projectSent || same(projectID, issue.ProjectID)) {
		projectID, projectSent = nil, true
	}
	if projectSent && !same(projectID, issue.ProjectID) {
		if projectID == nil {
			change(models.ActivityProject, "removed from project")
		} else {
			project, err := projectIn(ctx, &team, *projectID)
			if err != nil {
				return err
			}
			change(models.ActivityProject, "moved to project %q", project.Name)
		}
		values["project_id"] = projectID
	} else {
		projectID = issue.ProjectID
	}

	// A milestone is its project's, so it stays behind in the same way.
	milestoneID, milestoneSent := form.MilestoneID.Get()
	if _, left := values["project_id"]; left && (!milestoneSent || same(milestoneID, issue.MilestoneID)) {
		milestoneID, milestoneSent = nil, true
	}
	if milestoneSent && !same(milestoneID, issue.MilestoneID) {
		if milestoneID == nil {
			change(models.ActivityMilestone, "removed from milestone")
		} else {
			milestone, err := milestoneIn(ctx, projectID, *milestoneID)
			if err != nil {
				return err
			}
			change(models.ActivityMilestone, "added to milestone %q", milestone.Name)
		}
		values["milestone_id"] = milestoneID
	}

	// A copy, as saving writes over the issue's own.
	var fromSprintID *uuid.UUID
	if issue.SprintID != nil {
		from := *issue.SprintID
		fromSprintID = &from
	}
	sprintID, sprintSent := form.SprintID.Get()
	if moved && (!sprintSent || same(sprintID, issue.SprintID)) {
		sprintID, sprintSent = nil, true
	}
	if sprintSent && !same(sprintID, issue.SprintID) {
		if sprintID == nil {
			change(models.ActivitySprint, "removed from sprint")
		} else {
			sprint, err := sprintIn(ctx, &team, user, *sprintID)
			if err != nil {
				return err
			}
			change(models.ActivitySprint, "added to sprint %q", sprint.Title)
		}
		values["sprint_id"] = sprintID
	}

	dates := []struct {
		sent    validation.Sometimes[*string]
		current *time.Time
		column  string
		name    string
		field   models.ActivityField
	}{
		{form.StartDate, issue.StartDate, "start_date", "start date", models.ActivityStartDate},
		{form.DueDate, issue.DueDate, "due_date", "due date", models.ActivityDueDate},
	}
	for _, date := range dates {
		value, ok := date.sent.Get()
		if !ok {
			continue
		}
		parsed, err := parseDate(value)
		if err != nil {
			return err
		}
		values[date.column] = parsed

		switch {
		case parsed == nil && date.current != nil:
			change(date.field, "removed %s", date.name)
		case parsed != nil && (date.current == nil || !date.current.Equal(*parsed)):
			change(date.field, "set %s to %s", date.name, parsed.Format("Jan 2, 2006"))
		}
	}

	if points, ok := form.StoryPoints.Get(); ok {
		if points != nil && (*points < 0 || *points > 1000) {
			return invalid("story points")
		}
		values["story_points"] = points
	}

	percentage, percentageSent := form.DonePercentage.Get()
	if percentageSent {
		if percentage == nil || *percentage < 0 || *percentage > 100 {
			return invalid("done percentage")
		}
		calculated, err := db.Table("issues").WhereEq("parent_issue_id", issue.ID).Exists(ctx)
		if err != nil {
			return err
		}
		if calculated {
			return web.Errorf(http.StatusBadRequest, "Done percentage is calculated from sub-issues")
		}
		values["done_percentage"] = *percentage
	}

	if ids, ok := form.TagIDs.Get(); ok {
		message, err := retag(ctx, workspace, issue, ids)
		if err != nil {
			return err
		}
		if message != "" {
			change(models.ActivityTags, "%s", message)
			values["updated_at"] = time.Now().UTC()
		}
	}

	if sent, ok := form.CustomFields.Get(); ok {
		set, err := issue.SetCustomFields(ctx, workspace, sent)
		if err != nil {
			return err
		}
		if len(set) > 0 {
			changes = append(changes, set...)
			values["updated_at"] = time.Now().UTC()
		}
	}

	before := issue.Description
	if len(values) > 0 {
		if err := model.Update(ctx, issue, values); err != nil {
			return err
		}
	}
	for _, tracked := range []string{"status_id", "story_points", "sprint_id"} {
		if _, saved := values[tracked]; saved {
			if err := issue.Track(ctx); err != nil {
				return err
			}
			break
		}
	}
	if err := issue.Record(ctx, user.ID, changes...); err != nil {
		return err
	}
	if _, saved := values["sprint_id"]; saved {
		if err := issue.MovedSprint(ctx, user, fromSprintID, sprintID); err != nil {
			return err
		}
	}
	if newAssignee != nil {
		if err := issue.Subscribe(ctx, *newAssignee); err != nil {
			return err
		}
	}
	mentioned, err := models.NewlyMentioned(ctx, issue, user, before, issue.Description)
	if err != nil {
		return err
	}
	if err := notify(ctx, issue, user, changes, newAssignee, mentioned); err != nil {
		return err
	}
	if percentageSent {
		if err := models.RecalculateProgress(ctx, issue.ParentIssueID); err != nil {
			return err
		}
	}
	if len(values) == 0 && len(changes) == 0 {
		return nil
	}
	if err := issue.Triggered(ctx, user, models.TriggerIssueUpdated, nil, changes...); err != nil {
		return err
	}

	return event.Dispatch(broadcast.ToOthers(ctx), events.IssueChanged{
		WorkspaceID: workspace.ID,
		IssueID:     issue.ID,
		FromTeamID:  fromTeamID,
		Progress:    percentageSent,
	})
}

// notify tells the issue's followers what changed, those whom its description
// now mentions of that, and a new assignee that the issue is theirs. Nobody is
// told twice: a change of assignee only reaches them as the assignment, and a
// change of description reaches those it mentions as the mention.
func notify(ctx context.Context, issue *models.Issue, user *models.User, changes []models.Change, newAssignee *uuid.UUID, mentioned []uuid.UUID) error {
	var followed []models.Change
	for _, change := range changes {
		switch change.Field {
		case models.ActivityAssignee:
			continue
		case models.ActivityDescription:
			change.Told = mentioned
		}
		followed = append(followed, change)
	}
	if err := issue.NotifyFollowers(ctx, user, models.NotificationActivity, followed...); err != nil {
		return err
	}
	if err := models.NotifyMentioned(ctx, issue, user, mentioned); err != nil {
		return err
	}
	if newAssignee == nil {
		return nil
	}

	return issue.NotifyAssignee(ctx, user, *newAssignee)
}

func retag(ctx context.Context, workspace *models.Workspace, issue *models.Issue, ids []uuid.UUID) (string, error) {
	tags, err := tagsIn(ctx, workspace, ids)
	if err != nil {
		return "", err
	}
	before, err := model.Related[models.Tag](issue, "tags").Get(ctx)
	if err != nil {
		return "", err
	}
	if _, err := model.Sync(ctx, issue, "tags", tagIDs(tags)); err != nil {
		return "", err
	}

	var clauses []string
	if added := missingFrom(before, tags); added != "" {
		clauses = append(clauses, "added "+added)
	}
	if removed := missingFrom(tags, before); removed != "" {
		clauses = append(clauses, "removed "+removed)
	}

	return strings.Join(clauses, " and "), nil
}

func missingFrom(tags, others []models.Tag) string {
	var names []string
	for _, other := range others {
		if !slices.ContainsFunc(tags, func(tag models.Tag) bool { return tag.ID == other.ID }) {
			names = append(names, other.Name)
		}
	}

	switch len(names) {
	case 0:
		return ""
	case 1:
		return "tag " + names[0]
	}

	return "tags " + strings.Join(names, ", ")
}

func same(a, b *uuid.UUID) bool {
	if a == nil || b == nil {
		return a == b
	}

	return *a == *b
}
