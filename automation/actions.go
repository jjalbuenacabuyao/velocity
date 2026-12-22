package automation

import (
	"context"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"time"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/web"

	"app/handlers/comments"
	"app/handlers/issues"
	"app/handlers/sprints"
	"app/models"
	"app/policies"
)

func some[T any](value T) validation.Sometimes[T] {
	return validation.Sometimes[T]{Value: value, Present: true}
}

// act takes an action step and says what it did.
func (r *runner) act(ctx context.Context, step models.Step) (string, error) {
	switch step.Kind {
	case models.StepSetStatus:
		if step.StatusID == nil {
			return "", invalid("No status is chosen.")
		}
		name, err := r.name(ctx, "statuses", *step.StatusID)
		if err != nil {
			return "", err
		}

		return "Set the status to " + name + ".", r.change(ctx, issues.UpdateIssue{StatusID: some(*step.StatusID)})

	case models.StepSetPriority:
		if step.PriorityLevelID == nil {
			return "Removed the priority.", r.change(ctx, issues.UpdateIssue{PriorityLevelID: some[*uuid.UUID](nil)})
		}
		name, err := r.name(ctx, "priority_levels", *step.PriorityLevelID)
		if err != nil {
			return "", err
		}

		return "Set the priority to " + name + ".", r.change(ctx, issues.UpdateIssue{PriorityLevelID: some(step.PriorityLevelID)})

	case models.StepAssign:
		return r.assign(ctx, step)

	case models.StepAddTags, models.StepRemoveTags:
		return r.retag(ctx, step)

	case models.StepSetDueDate:
		if step.Days == nil {
			return "Removed the due date.", r.change(ctx, issues.UpdateIssue{DueDate: some[*string](nil)})
		}
		due := time.Now().UTC().AddDate(0, 0, *step.Days)
		date := due.Format(time.DateOnly)

		return "Set the due date to " + due.Format("Jan 2, 2006") + ".", r.change(ctx, issues.UpdateIssue{DueDate: some(&date)})

	case models.StepComment:
		return r.addComment(ctx, step)

	case models.StepCreateIssue:
		return r.createIssue(ctx, step)

	case models.StepMoveToSprint:
		return r.moveToSprint(ctx, step)

	case models.StepMoveUnfinished:
		return r.moveUnfinished(ctx, step)

	case models.StepCreateSprint:
		return r.createSprint(ctx, step)
	}

	return "", invalid(fmt.Sprintf("This automation can't %s.", step.Kind))
}

func invalid(message string) error {
	return web.Errorf(http.StatusUnprocessableEntity, "%s", message)
}

func (r *runner) name(ctx context.Context, table string, id uuid.UUID) (string, error) {
	name, err := db.Table(table).
		WhereEq("id", id).
		WhereEq("workspace_id", r.workspace.ID).
		Value[string](ctx, "name")
	if db.IsNotFound(err) {
		return "", invalid("What the step names has been deleted.")
	}

	return name, err
}

// change edits the issue as the update handler does, after reading it again
// with the workspace locked.
func (r *runner) change(ctx context.Context, form issues.UpdateIssue) error {
	if r.issue == nil {
		return invalid("A scheduled automation has no issue to change.")
	}

	return db.Transaction(ctx, func(ctx context.Context) error {
		if err := r.workspace.Lock(ctx); err != nil {
			return err
		}
		issue, err := model.Related[models.Issue](&r.workspace, "issues").Find(ctx, r.issue.ID)
		if db.IsNotFound(err) {
			return errIssueGone
		}
		if err != nil {
			return err
		}
		if err := auth.Authorize(ctx, policies.EditIssue(&r.workspace, &issue)); err != nil {
			return err
		}
		if err := issues.Apply(ctx, &r.workspace, &issue, &r.actor, form); err != nil {
			return err
		}
		r.issue = &issue

		return nil
	})
}

func (r *runner) assign(ctx context.Context, step models.Step) (string, error) {
	if r.issue == nil {
		return "", invalid("A scheduled automation has no issue to assign.")
	}

	var to *uuid.UUID
	switch step.AssignTo {
	case models.AssignUser:
		to = step.UserID
	case models.AssignCreator:
		to = r.issue.CreatedByID
	case models.AssignTriggeredBy:
		if r.triggeredBy != nil {
			to = &r.triggeredBy.ID
		}
	case models.AssignNobody:
		return "Removed the assignee.", r.change(ctx, issues.UpdateIssue{AssigneeID: some[*uuid.UUID](nil)})
	}
	if to == nil {
		return "Nobody to assign: their account is gone.", nil
	}

	user, err := model.Query[models.User]().WhereEq("id", *to).First(ctx)
	if db.IsNotFound(err) {
		return "Nobody to assign: their account is gone.", nil
	}
	if err != nil {
		return "", err
	}

	return fmt.Sprintf("Assigned it to %s %s.", user.FirstName, user.LastName),
		r.change(ctx, issues.UpdateIssue{AssigneeID: some(to)})
}

func (r *runner) retag(ctx context.Context, step models.Step) (string, error) {
	if r.issue == nil {
		return "", invalid("A scheduled automation has no issue to tag.")
	}
	if err := r.refresh(ctx); err != nil {
		return "", err
	}

	tags := slices.Clone(r.tagIDs)
	for _, id := range step.TagIDs {
		has := slices.Contains(tags, id)
		switch {
		case step.Kind == models.StepAddTags && !has:
			tags = append(tags, id)
		case step.Kind == models.StepRemoveTags && has:
			tags = slices.DeleteFunc(tags, func(tag uuid.UUID) bool { return tag == id })
		}
	}
	if len(tags) == len(r.tagIDs) {
		if step.Kind == models.StepAddTags {
			return "It had the tags already.", nil
		}

		return "It had none of the tags.", nil
	}

	message := "Added the tags."
	if step.Kind == models.StepRemoveTags {
		message = "Removed the tags."
	}

	return message, r.change(ctx, issues.UpdateIssue{TagIDs: some(tags)})
}

func (r *runner) addComment(ctx context.Context, step models.Step) (string, error) {
	if r.issue == nil && r.sprint == nil {
		return "", invalid("A scheduled automation has nothing to comment on.")
	}
	text, err := r.fill(ctx, step.Text)
	if err != nil {
		return "", err
	}
	content := paragraphs(text)
	if content == "" || plainText(content) == "" {
		return "", invalid("The comment is empty.")
	}

	if r.issue == nil {
		err = db.Transaction(ctx, func(ctx context.Context) error {
			sprint, err := r.visibleSprint(ctx, r.sprint.ID)
			if err != nil {
				return err
			}
			record := models.Comment{
				Subject:     sprint.Subject(),
				CreatedByID: &r.actor.ID,
				Content:     content,
			}

			return comments.Post(ctx, &sprint, &r.actor, &record, nil)
		})

		return "Added a comment to the sprint.", err
	}

	err = db.Transaction(ctx, func(ctx context.Context) error {
		issue, err := model.Related[models.Issue](&r.workspace, "issues").Find(ctx, r.issue.ID)
		if db.IsNotFound(err) {
			return errIssueGone
		}
		if err != nil {
			return err
		}
		if err := auth.Authorize(ctx, policies.ViewIssue(&r.workspace, &issue)); err != nil {
			return err
		}
		record := models.Comment{
			Subject:     issue.Subject(),
			CreatedByID: &r.actor.ID,
			Content:     content,
		}

		return comments.Post(ctx, &issue, &r.actor, &record, nil)
	})

	return "Added a comment.", err
}

func (r *runner) createIssue(ctx context.Context, step models.Step) (string, error) {
	title, err := r.fill(ctx, step.Title)
	if err != nil {
		return "", err
	}
	title = truncate(title, 255)
	if title == "" {
		return "", invalid("The new issue has no title.")
	}
	if step.StatusID == nil {
		return "", invalid("No status is chosen for the new issue.")
	}
	description, err := r.fill(ctx, step.Text)
	if err != nil {
		return "", err
	}

	form := issues.StoreIssue{
		Title:           title,
		Description:     "",
		StatusID:        *step.StatusID,
		TeamID:          r.team.ID,
		PriorityLevelID: step.PriorityLevelID,
		AssigneeID:      step.UserID,
		TagIDs:          step.TagIDs,
	}
	if description != "" {
		form.Description = paragraphs(description)
	}
	if step.SubIssue && r.issue != nil {
		form.ParentIssueID = &r.issue.ID
	}
	if err := auth.Authorize(ctx, policies.JoinTeamIssues(&r.workspace, &r.team)); err != nil {
		return "", err
	}

	var created models.Issue
	err = db.Transaction(ctx, func(ctx context.Context) error {
		if step.SprintTo != "" {
			sprint, err := r.sprintFor(ctx, step.SprintTo, step.SprintID)
			if err != nil {
				return err
			}
			if sprint != nil {
				form.SprintID = &sprint.ID
			}
		}
		created, err = issues.Create(ctx, &r.workspace, &r.actor, form)

		return err
	})
	if err != nil {
		return "", err
	}

	if step.SubIssue && r.issue != nil {
		return fmt.Sprintf("Created %s under %s.", created.IssueKey, r.issue.IssueKey), nil
	}

	return fmt.Sprintf("Created %s.", created.IssueKey), nil
}

func truncate(text string, size int) string {
	runes := []rune(text)
	if len(runes) <= size {
		return text
	}

	return string(runes[:size])
}

// sprintFor finds the sprint of the team that a step names, as the actor sees
// them: the active one, the next one planned, the one chosen, or the one that
// set the run off. It is nil for none.
func (r *runner) sprintFor(ctx context.Context, to string, chosen *uuid.UUID) (*models.Sprint, error) {
	query := models.VisibleSprints(model.Related[models.Sprint](&r.team, "sprints"), r.actor.ID)
	stage := func(stage models.SprintStatusType) *model.Builder[models.Sprint] {
		return query.WhereIn("sprint_status_id", db.Table("sprint_statuses").
			WhereEq("sprint_status_type", stage).
			Select("id"))
	}

	var sprint models.Sprint
	var err error
	switch to {
	case models.SprintToNone:
		return nil, nil
	case models.SprintToTrigger:
		if r.sprint == nil {
			return nil, invalid("No sprint set this run off.")
		}
		sprint, err = r.visibleSprint(ctx, r.sprint.ID)
	case models.SprintToActive:
		sprint, err = stage(models.SprintActive).First(ctx)
		if db.IsNotFound(err) {
			return nil, invalid("The team has no active sprint.")
		}
	case models.SprintToNext:
		if r.sprint != nil {
			query = query.WhereNe("id", r.sprint.ID)
		}
		sprint, err = stage(models.SprintPlanning).
			OrderByRaw("start_date asc nulls last").
			OrderBy("created_at").
			OrderBy("id").
			First(ctx)
		if db.IsNotFound(err) {
			return nil, invalid("The team has no sprint planned next.")
		}
	case models.SprintToChosen:
		if chosen == nil {
			return nil, invalid("No sprint is chosen.")
		}
		sprint, err = query.Find(ctx, *chosen)
		if db.IsNotFound(err) {
			return nil, invalid("The chosen sprint no longer exists.")
		}
	default:
		return nil, invalid("No sprint is chosen.")
	}
	if err != nil {
		return nil, err
	}

	return &sprint, nil
}

// whereTo says where a step put issues, for its result.
func whereTo(sprint *models.Sprint) string {
	if sprint == nil {
		return "the backlog"
	}

	return fmt.Sprintf("“%s”", sprint.Title)
}

func (r *runner) moveToSprint(ctx context.Context, step models.Step) (string, error) {
	if r.issue == nil {
		return "", invalid("This automation has no issue to move.")
	}

	sprint, err := r.sprintFor(ctx, step.SprintTo, step.SprintID)
	if err != nil {
		return "", err
	}
	var to *uuid.UUID
	if sprint != nil {
		to = &sprint.ID
	}
	if (to == nil && r.issue.SprintID == nil) || (to != nil && r.issue.SprintID != nil && *to == *r.issue.SprintID) {
		return "It was in " + whereTo(sprint) + " already.", nil
	}

	if sprint == nil {
		return "Took it out of its sprint.", r.change(ctx, issues.UpdateIssue{SprintID: some(to)})
	}

	return "Moved it to " + whereTo(sprint) + ".", r.change(ctx, issues.UpdateIssue{SprintID: some(to)})
}

// moveUnfinished moves the sprint's issues that aren't done, cancelled or
// duplicates on, all of them or none.
func (r *runner) moveUnfinished(ctx context.Context, step models.Step) (string, error) {
	if r.sprint == nil {
		return "", invalid("This automation has no sprint to move issues out of.")
	}

	var moved int
	var target *models.Sprint
	err := db.Transaction(ctx, func(ctx context.Context) error {
		if err := r.workspace.Lock(ctx); err != nil {
			return err
		}
		sprint, err := r.visibleSprint(ctx, r.sprint.ID)
		if err != nil {
			return err
		}
		target, err = r.sprintFor(ctx, step.SprintTo, step.SprintID)
		if err != nil {
			return err
		}
		if target != nil && target.ID == sprint.ID {
			return invalid("The issues are in that sprint already.")
		}
		var to *uuid.UUID
		if target != nil {
			to = &target.ID
		}

		unfinished, err := model.Related[models.Issue](&r.workspace, "issues").
			WhereEq("sprint_id", sprint.ID).
			WhereIn("status_id", db.Table("statuses").
				WhereIn("status_type", []int{int(models.StatusBacklog), int(models.StatusInProgress)}).
				Select("id")).
			OrderBy("created_at").
			OrderBy("id").
			Get(ctx)
		if err != nil {
			return err
		}
		for _, issue := range unfinished {
			if err := auth.Authorize(ctx, policies.EditIssue(&r.workspace, &issue)); err != nil {
				return err
			}
			if err := issues.Apply(ctx, &r.workspace, &issue, &r.actor, issues.UpdateIssue{SprintID: some(to)}); err != nil {
				return err
			}
		}
		moved = len(unfinished)

		return nil
	})
	if err != nil {
		return "", err
	}

	switch moved {
	case 0:
		return "Every issue of the sprint was finished.", nil
	case 1:
		return "Moved 1 unfinished issue to " + whereTo(target) + ".", nil
	}

	return fmt.Sprintf("Moved %d unfinished issues to %s.", moved, whereTo(target)), nil
}

func (r *runner) createSprint(ctx context.Context, step models.Step) (string, error) {
	title, err := r.fill(ctx, step.Title)
	if err != nil {
		return "", err
	}
	title = truncate(strings.TrimSpace(title), 255)
	if title == "" {
		return "", invalid("The new sprint has no title.")
	}
	description, err := r.fill(ctx, step.Text)
	if err != nil {
		return "", err
	}
	if err := auth.Authorize(ctx, policies.ManageTeam(&r.workspace, &r.team)); err != nil {
		return "", err
	}

	form := sprints.StoreSprint{Title: title, SprintStatusID: step.SprintStatusID}
	if description != "" {
		form.Description = paragraphs(description)
	}
	start := time.Now().UTC()
	if step.StartIn != nil {
		start = start.AddDate(0, 0, *step.StartIn)
	}
	startDate := start.Format(time.DateOnly)
	form.StartDate = &startDate
	if step.Length != nil {
		endDate := start.AddDate(0, 0, *step.Length).Format(time.DateOnly)
		form.EndDate = &endDate
	}

	var created models.Sprint
	err = db.Transaction(ctx, func(ctx context.Context) error {
		created, err = sprints.Create(ctx, &r.workspace, &r.team, &r.actor, form)

		return err
	})
	if err != nil {
		return "", err
	}

	return fmt.Sprintf("Created the sprint “%s”.", created.Title), nil
}
