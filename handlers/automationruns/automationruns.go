package automationruns

import (
	"net/http"
	"time"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/automation"
	"app/handlers/access"
	"app/models"
	"app/policies"
)

// StoreRun is a test run, on the issue or the sprint it names unless the
// automation runs on a schedule.
type StoreRun struct {
	IssueID  *uuid.UUID `json:"issueId"`
	SprintID *uuid.UUID `json:"sprintId"`
}

type issueRef struct {
	ID       uuid.UUID `json:"id"`
	TeamID   uuid.UUID `json:"teamId"`
	IssueKey string    `json:"issueKey"`
	Title    string    `json:"title"`
}

type sprintRef struct {
	ID     uuid.UUID `json:"id"`
	TeamID uuid.UUID `json:"teamId"`
	Title  string    `json:"title"`
}

type view struct {
	models.AutomationRun
	// Issue and Sprint are left out for someone who may not see them.
	Issue  *issueRef  `json:"issue"`
	Sprint *sprintRef `json:"sprint"`
}

func Index(r *web.Request) *web.Response {
	workspace, record, err := access.Automation(r, policies.ViewAutomation)
	if err != nil {
		return web.Fail(err)
	}

	runs, err := model.Query[models.AutomationRun]().
		WhereEq("automation_id", record.ID).
		Where("started_at", ">=", time.Now().UTC().Add(-models.RunHistory)).
		OrderByDesc("started_at").
		OrderByDesc("id").
		Limit(200).
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	views, err := describe(r, &workspace, runs)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(views)
}

func Store(r *web.Request) *web.Response {
	workspace, record, err := access.Automation(r, policies.ManageAutomation)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreRun]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	input := automation.Input{Source: models.RunFromTest, TriggeredBy: &user.ID}
	switch record.TriggerType.RunsOn() {
	case models.OnSprint:
		if form.SprintID == nil {
			return web.Abortf(http.StatusBadRequest, "Choose a sprint to test the automation on")
		}
		sprint, err := models.VisibleSprints(model.Query[models.Sprint]().WhereEq("workspace_id", workspace.ID), user.ID).
			Find(r, *form.SprintID)
		if db.IsNotFound(err) {
			return web.Abortf(http.StatusBadRequest, "Invalid sprint")
		}
		if err != nil {
			return web.Fail(err)
		}
		if sprint.TeamID != record.TeamID {
			return web.Abortf(http.StatusBadRequest, "Choose a sprint of the automation's team")
		}
		input.SprintID = &sprint.ID
	case models.OnIssue:
		if form.IssueID == nil {
			return web.Abortf(http.StatusBadRequest, "Choose an issue to test the automation on")
		}
		issue, err := model.Related[models.Issue](&workspace, "issues").Find(r, *form.IssueID)
		if db.IsNotFound(err) {
			return web.Abortf(http.StatusBadRequest, "Invalid issue")
		}
		if err != nil {
			return web.Fail(err)
		}
		if err := auth.Authorize(r, policies.ViewIssue(&workspace, &issue)); err != nil {
			return web.Fail(err)
		}
		if issue.TeamID != record.TeamID {
			return web.Abortf(http.StatusBadRequest, "Choose an issue of the automation's team")
		}
		input.IssueID = &issue.ID
	}

	run, err := automation.Run(r, record, input)
	if err != nil {
		return web.Fail(err)
	}

	views, err := describe(r, &workspace, []models.AutomationRun{run})
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(views[0])
}

func describe(r *web.Request, workspace *models.Workspace, runs []models.AutomationRun) ([]view, error) {
	views := make([]view, len(runs))
	ids, sprintIDs := []uuid.UUID{}, []uuid.UUID{}
	for i, run := range runs {
		views[i] = view{AutomationRun: run}
		if run.IssueID != nil {
			ids = append(ids, *run.IssueID)
		}
		if run.SprintID != nil {
			sprintIDs = append(sprintIDs, *run.SprintID)
		}
	}
	if len(sprintIDs) > 0 {
		// The runs' sprints are the automation's team's, which the viewer sees.
		sprints, err := models.VisibleSprints(model.Query[models.Sprint]().WhereIn("id", sprintIDs), r.User[models.User]().ID).Get(r)
		if err != nil {
			return nil, err
		}
		byID := map[uuid.UUID]*sprintRef{}
		for _, sprint := range sprints {
			byID[sprint.ID] = &sprintRef{ID: sprint.ID, TeamID: sprint.TeamID, Title: sprint.Title}
		}
		for i, run := range runs {
			if run.SprintID != nil {
				views[i].Sprint = byID[*run.SprintID]
			}
		}
	}
	if len(ids) == 0 {
		return views, nil
	}

	visibility, err := workspace.VisibilityOf(r, r.User[models.User]())
	if err != nil {
		return nil, err
	}
	issues, err := visibility.Scope(db.Table("issues").WhereIn("issues.id", ids)).
		Select("issues.id", "issues.team_id", "issues.issue_key", "issues.title").
		Get[issueRef](r)
	if err != nil {
		return nil, err
	}
	byID := map[uuid.UUID]*issueRef{}
	for _, issue := range issues {
		byID[issue.ID] = &issue
	}
	for i, run := range runs {
		if run.IssueID != nil {
			views[i].Issue = byID[*run.IssueID]
		}
	}

	return views, nil
}
