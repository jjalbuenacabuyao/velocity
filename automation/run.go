// Package automation carries out a team's automations: it decides which ones
// something done to an issue or a sprint sets off, takes their steps as the
// person each acts as, and keeps a record of every run.
package automation

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"time"
	"uuid"

	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
	"app/policies"
)

// Input is what set a run off: an issue, a sprint, or for a scheduled run
// neither.
type Input struct {
	Source      models.RunSource
	IssueID     *uuid.UUID
	SprintID    *uuid.UUID
	TriggeredBy *uuid.UUID
	CommentID   *uuid.UUID
}

// Triggered is something done to an issue, as its team's automations hear of
// it.
type Triggered struct {
	IssueID   uuid.UUID
	ActorID   uuid.UUID
	Trigger   models.TriggerType
	Fields    []string
	CommentID *uuid.UUID
}

// RunTriggered runs each of the issue's team's automations that wait for what
// happened. One that fails doesn't keep the others from running.
func RunTriggered(ctx context.Context, e Triggered) error {
	issue, err := model.Query[models.Issue]().WhereEq("id", e.IssueID).First(ctx)
	if db.IsNotFound(err) {
		return nil
	}
	if err != nil {
		return err
	}

	automations, err := model.Query[models.Automation]().
		WhereEq("team_id", issue.TeamID).
		WhereEq("trigger_type", e.Trigger).
		WhereEq("enabled", true).
		OrderBy("created_at").
		OrderBy("id").
		Get(ctx)
	if err != nil {
		return err
	}

	for _, automation := range automations {
		if !waitsFor(automation.Trigger.V, e.Fields) {
			continue
		}
		_, err := Run(ctx, automation, Input{
			Source:      models.RunFromEvent,
			IssueID:     &issue.ID,
			TriggeredBy: &e.ActorID,
			CommentID:   e.CommentID,
		})
		if err != nil {
			laravel.Report(ctx, err)
		}
	}

	return nil
}

// SprintTriggered is a sprint entering a stage, as its team's automations hear
// of it.
type SprintTriggered struct {
	SprintID uuid.UUID
	ActorID  uuid.UUID
	Trigger  models.TriggerType
}

// RunSprintTriggered runs each of the sprint's team's automations that wait for
// its new stage.
func RunSprintTriggered(ctx context.Context, e SprintTriggered) error {
	sprint, err := model.Query[models.Sprint]().WhereEq("id", e.SprintID).First(ctx)
	if db.IsNotFound(err) {
		return nil
	}
	if err != nil {
		return err
	}

	automations, err := model.Query[models.Automation]().
		WhereEq("team_id", sprint.TeamID).
		WhereEq("trigger_type", e.Trigger).
		WhereEq("enabled", true).
		OrderBy("created_at").
		OrderBy("id").
		Get(ctx)
	if err != nil {
		return err
	}

	for _, automation := range automations {
		_, err := Run(ctx, automation, Input{
			Source:      models.RunFromEvent,
			SprintID:    &sprint.ID,
			TriggeredBy: &e.ActorID,
		})
		if err != nil {
			laravel.Report(ctx, err)
		}
	}

	return nil
}

func waitsFor(trigger models.Trigger, changed []string) bool {
	if trigger.Type != models.TriggerIssueUpdated || len(trigger.Fields) == 0 {
		return true
	}

	return slices.ContainsFunc(changed, func(field string) bool {
		return slices.Contains(trigger.Fields, field)
	})
}

// errSkipped is a run with nothing to act on.
type errSkipped struct{ reason string }

func (e errSkipped) Error() string { return e.reason }

// errStopped ends a run at the step that failed, which its result says.
var errStopped = errors.New("stopped")

// Run takes the automation's steps and records how it went. Only a failure to
// keep the record is returned: what went wrong in a step is in the run.
func Run(ctx context.Context, automation models.Automation, in Input) (models.AutomationRun, error) {
	started := time.Now().UTC()
	r := &runner{automation: automation, in: in}

	status, message := models.RunSucceeded, ""
	err := r.run(ctx)
	var skipped errSkipped
	switch {
	case errors.As(err, &skipped):
		status, message = models.RunSkipped, skipped.reason
	case errors.Is(err, errStopped):
		status = models.RunFailed
		if len(r.results) > 0 {
			message = r.results[len(r.results)-1].Message
		}
	case err != nil:
		status, message = models.RunFailed, r.describe(ctx, err)
	}

	finished := time.Now().UTC()
	record := models.AutomationRun{
		AutomationID: automation.ID,
		Source:       in.Source,
		Status:       status,
		Error:        message,
		Trigger:      automation.Trigger,
		Steps:        automation.Steps,
		Results:      db.NewJSON(append([]models.StepResult{}, r.results...)),
		StartedAt:    started,
		FinishedAt:   finished,
	}
	if r.issue != nil {
		record.IssueID = &r.issue.ID
	}
	if r.sprint != nil {
		record.SprintID = &r.sprint.ID
	}
	if err := model.Create(ctx, &record); err != nil {
		return record, err
	}

	_, err = db.Table("automation_runs").
		WhereEq("automation_id", automation.ID).
		Where("started_at", "<", finished.Add(-models.RunHistory)).
		Delete(ctx)

	return record, err
}

type runner struct {
	automation models.Automation
	in         Input
	results    []models.StepResult

	workspace   models.Workspace
	team        models.Team
	actor       models.User
	triggeredBy *models.User
	issue       *models.Issue
	sprint      *models.Sprint
	tagIDs      []uuid.UUID
	comment     string
}

func (r *runner) run(ctx context.Context) error {
	if err := r.prepare(ctx); err != nil {
		return err
	}
	// The run acts as its actor, and nothing it does sets off other automations.
	ctx = models.WithAutomation(auth.WithUser(ctx, &r.actor), &r.automation)

	switch {
	case r.issue != nil:
		if err := auth.Authorize(ctx, policies.EditIssue(&r.workspace, r.issue)); err != nil {
			return err
		}
	case r.sprint != nil:
		if _, err := r.visibleSprint(ctx, r.sprint.ID); err != nil {
			return err
		}
	default:
		if err := auth.Authorize(ctx, policies.ViewTeam(&r.workspace, &r.team)); err != nil {
			return err
		}
	}

	return r.steps(ctx, r.automation.Steps.V)
}

func (r *runner) prepare(ctx context.Context) error {
	workspace, err := model.Query[models.Workspace]().WhereEq("id", r.automation.WorkspaceID).First(ctx)
	if err != nil {
		return err
	}
	r.workspace = workspace

	team, err := model.Related[models.Team](&r.workspace, "teams").Find(ctx, r.automation.TeamID)
	if err != nil {
		return err
	}
	r.team = team

	if r.automation.ActorID == nil {
		return errNoActor
	}
	actor, err := model.Query[models.User]().WhereEq("id", *r.automation.ActorID).First(ctx)
	if err != nil {
		return err
	}
	r.actor = actor

	if id := r.in.TriggeredBy; id != nil {
		user, err := model.Query[models.User]().WhereEq("id", *id).First(ctx)
		if err == nil {
			r.triggeredBy = &user
		} else if !db.IsNotFound(err) {
			return err
		}
	}

	if r.in.IssueID != nil {
		issue, err := model.Related[models.Issue](&r.workspace, "issues").Find(ctx, *r.in.IssueID)
		if db.IsNotFound(err) {
			return errSkipped{"The issue no longer exists."}
		}
		if err != nil {
			return err
		}
		r.issue = &issue
		if issue.TeamID != r.automation.TeamID {
			return errSkipped{"The issue has moved to another team."}
		}
		if err := r.refresh(ctx); err != nil {
			return err
		}
	}

	if r.in.SprintID != nil {
		sprint, err := model.Query[models.Sprint]().
			WhereEq("workspace_id", r.workspace.ID).
			WhereEq("id", *r.in.SprintID).
			First(ctx)
		if db.IsNotFound(err) {
			return errSkipped{"The sprint no longer exists."}
		}
		if err != nil {
			return err
		}
		r.sprint = &sprint
		if sprint.TeamID != r.automation.TeamID {
			return errSkipped{"The sprint belongs to another team."}
		}
	}

	if r.in.CommentID != nil {
		content, err := db.Table("comments").WhereEq("id", *r.in.CommentID).Value[string](ctx, "content")
		if err != nil && !db.IsNotFound(err) {
			return err
		}
		r.comment = plainText(content)
	}

	return nil
}

// refresh reads the issue or the sprint again, as the steps before may have
// changed it.
func (r *runner) refresh(ctx context.Context) error {
	if r.sprint != nil {
		sprint, err := r.visibleSprint(ctx, r.sprint.ID)
		if err != nil {
			return err
		}
		r.sprint = &sprint
	}
	if r.issue == nil {
		return nil
	}

	issue, err := model.Related[models.Issue](&r.workspace, "issues").Find(ctx, r.issue.ID)
	if db.IsNotFound(err) {
		return errIssueGone
	}
	if err != nil {
		return err
	}
	tagIDs, err := db.Table("issue_tag").WhereEq("issue_id", issue.ID).Pluck[uuid.UUID](ctx, "tag_id")
	if err != nil {
		return err
	}
	r.issue, r.tagIDs = &issue, tagIDs

	return nil
}

// visibleSprint finds the team's sprint, as long as the actor may see it.
func (r *runner) visibleSprint(ctx context.Context, id uuid.UUID) (models.Sprint, error) {
	if err := auth.Authorize(ctx, policies.ViewTeam(&r.workspace, &r.team)); err != nil {
		return models.Sprint{}, err
	}
	sprint, err := models.VisibleSprints(model.Related[models.Sprint](&r.team, "sprints"), r.actor.ID).Find(ctx, id)
	if db.IsNotFound(err) {
		return sprint, auth.DenyAsNotFound()
	}

	return sprint, err
}

func (r *runner) steps(ctx context.Context, steps []models.Step) error {
	for _, step := range steps {
		started := time.Now()
		result := models.StepResult{StepID: step.ID, Status: models.RunSucceeded}

		var next []models.Step
		var err error
		if step.Kind == models.StepCondition {
			var holds bool
			if err = r.refresh(ctx); err == nil {
				holds = r.holds(step)
			}
			result.Branch, next = "no", step.No
			if holds {
				result.Branch, next = "yes", step.Yes
			}
		} else {
			result.Message, err = r.act(ctx, step)
		}

		result.DurationMs = time.Since(started).Milliseconds()
		if err != nil {
			result.Status, result.Branch, result.Message = models.RunFailed, "", r.describe(ctx, err)
			r.results = append(r.results, result)

			return errStopped
		}
		r.results = append(r.results, result)

		if err := r.steps(ctx, next); err != nil {
			return err
		}
	}

	return nil
}

// describe says what went wrong in words for the run's history. A failure of
// the application's own is reported too.
func (r *runner) describe(ctx context.Context, err error) string {
	var denial *auth.Denial
	if errors.As(err, &denial) {
		name := r.actor.FirstName + " " + r.actor.LastName
		if denial.Status == http.StatusNotFound {
			return fmt.Sprintf("%s, whom the automation acts as, can't see this any more.", name)
		}

		return fmt.Sprintf("%s, whom the automation acts as, isn't allowed to do this.", name)
	}

	var status interface{ StatusCode() int }
	if errors.As(err, &status) && status.StatusCode() < http.StatusInternalServerError {
		return err.Error()
	}
	if errors.Is(err, errNoActor) || errors.Is(err, errIssueGone) {
		return err.Error()
	}

	laravel.Report(ctx, err)

	return "Something went wrong."
}

var (
	errNoActor   = errors.New("Nobody to act as: the automation acts as whoever saves it next.")
	errIssueGone = errors.New("The issue no longer exists.")
)
