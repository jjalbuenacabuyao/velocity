package access

import (
	"net/http"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/policies"
)

func Workspace(r *web.Request, ability func(*models.Workspace) auth.Ability[models.User]) (models.Workspace, error) {
	workspace, err := model.FromRoute[models.Workspace](r, "workspace")
	if db.IsNotFound(err) {
		// Answer exactly as the policies do for someone who isn't a member.
		return workspace, auth.DenyAsNotFound()
	}
	if err != nil {
		return workspace, err
	}

	return workspace, auth.Authorize(r, ability(&workspace))
}

func Team(r *web.Request, ability func(*models.Workspace, *models.Team) auth.Ability[models.User]) (models.Workspace, models.Team, error) {
	var none models.Team

	workspace, err := Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return workspace, none, err
	}

	team, err := model.Related[models.Team](&workspace, "teams").FromRoute(r, "team")
	if db.IsNotFound(err) {
		return workspace, none, auth.DenyAsNotFound()
	}
	if err != nil {
		return workspace, none, err
	}

	return workspace, team, auth.Authorize(r, ability(&workspace, &team))
}

func Issue(r *web.Request, ability func(*models.Workspace, *models.Issue) auth.Ability[models.User]) (models.Workspace, models.Issue, error) {
	var none models.Issue

	workspace, err := Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return workspace, none, err
	}

	issue, err := model.Related[models.Issue](&workspace, "issues").FromRoute(r, "issue")
	if db.IsNotFound(err) {
		return workspace, none, auth.DenyAsNotFound()
	}
	if err != nil {
		return workspace, none, err
	}

	return workspace, issue, auth.Authorize(r, ability(&workspace, &issue))
}

// Sprint finds a sprint of the workspace that isn't someone else's draft, and
// checks what the user may do in its team.
func Sprint(r *web.Request, ability func(*models.Workspace, *models.Team) auth.Ability[models.User]) (models.Workspace, models.Sprint, error) {
	var none models.Sprint

	workspace, err := Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return workspace, none, err
	}

	sprint, err := models.VisibleSprints(model.Query[models.Sprint]().WhereEq("workspace_id", workspace.ID), r.User[models.User]().ID).
		FromRoute(r, "sprint")
	if db.IsNotFound(err) {
		return workspace, none, auth.DenyAsNotFound()
	}
	if err != nil {
		return workspace, none, err
	}
	team, err := model.Related[models.Team](&workspace, "teams").Find(r, sprint.TeamID)
	if err != nil {
		return workspace, none, err
	}

	return workspace, sprint, auth.Authorize(r, ability(&workspace, &team))
}

// Thread finds the issue or the sprint in the route and checks that the user may
// see it.
func Thread(r *web.Request) (models.Workspace, models.Thread, error) {
	return thread(r, policies.ViewIssue, policies.ViewTeam)
}

// EditableThread also checks that the user may change it.
func EditableThread(r *web.Request) (models.Workspace, models.Thread, error) {
	return thread(r, policies.EditIssue, policies.ManageTeam)
}

func thread(
	r *web.Request,
	onIssue func(*models.Workspace, *models.Issue) auth.Ability[models.User],
	onSprint func(*models.Workspace, *models.Team) auth.Ability[models.User],
) (models.Workspace, models.Thread, error) {
	if r.PathValue("sprint") != "" {
		workspace, sprint, err := Sprint(r, onSprint)

		return workspace, &sprint, err
	}

	workspace, issue, err := Issue(r, onIssue)

	return workspace, &issue, err
}

func WorkspaceQuery(r *web.Request) (models.Workspace, models.WorkspaceRole, error) {
	id, err := uuid.Parse(r.URL.Query().Get("workspaceId"))
	if err != nil {
		return models.Workspace{}, "", web.Errorf(http.StatusBadRequest, "Invalid workspace id")
	}

	workspace := models.Workspace{ID: id}
	role, err := workspace.RoleOf(r, r.User[models.User]().ID)
	if err != nil {
		return workspace, "", err
	}

	return workspace, role, auth.Allow(role != "")
}

func Project(r *web.Request) (models.Workspace, models.Project, error) {
	var none models.Project

	workspace, err := Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return workspace, none, err
	}

	project, err := model.Related[models.Project](&workspace, "projects").FromRoute(r, "project")

	return workspace, project, err
}

// ManagedProject finds the project in the route and checks that the user may
// change it.
func ManagedProject(r *web.Request) (models.Workspace, models.Project, error) {
	workspace, project, err := Project(r)
	if err != nil {
		return workspace, project, err
	}

	return workspace, project, auth.Authorize(r, policies.ManageProject(&workspace, &project))
}

func Page(r *web.Request, ability func(*models.Workspace, *models.Page) auth.Ability[models.User]) (models.Workspace, models.Page, error) {
	var none models.Page

	workspace, err := Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return workspace, none, err
	}

	page, err := model.Related[models.Page](&workspace, "pages").FromRoute(r, "page")
	if db.IsNotFound(err) {
		return workspace, none, auth.DenyAsNotFound()
	}
	if err != nil {
		return workspace, none, err
	}

	return workspace, page, auth.Authorize(r, ability(&workspace, &page))
}

// Automation finds an automation of the workspace, and checks what the user may
// do in its team.
func Automation(r *web.Request, ability func(*models.Workspace, *models.Team) auth.Ability[models.User]) (models.Workspace, models.Automation, error) {
	var none models.Automation

	workspace, err := Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return workspace, none, err
	}

	automation, err := model.Related[models.Automation](&workspace, "automations").FromRoute(r, "automation")
	if db.IsNotFound(err) {
		return workspace, none, auth.DenyAsNotFound()
	}
	if err != nil {
		return workspace, none, err
	}
	team, err := model.Related[models.Team](&workspace, "teams").Find(r, automation.TeamID)
	if err != nil {
		return workspace, none, err
	}

	return workspace, automation, auth.Authorize(r, ability(&workspace, &team))
}

// Scrumsheet finds the member whose scrumsheet is in the route, and checks that
// the user may see it.
func Scrumsheet(r *web.Request) (models.Workspace, uuid.UUID, error) {
	workspace, err := Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return workspace, uuid.UUID{}, err
	}

	ownerID, err := uuid.Parse(r.PathValue("user"))
	if err != nil {
		return workspace, ownerID, auth.DenyAsNotFound()
	}

	return workspace, ownerID, auth.Authorize(r, policies.ViewScrumsheet(&workspace, ownerID))
}

// ScrumTask finds one of the user's own scrum tasks. Nobody may change someone
// else's, not even an admin, so to them it's a 404.
func ScrumTask(r *web.Request) (models.Workspace, models.ScrumTask, error) {
	var none models.ScrumTask

	workspace, err := Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return workspace, none, err
	}

	task, err := model.Related[models.ScrumTask](&workspace, "scrum_tasks").
		WhereEq("user_id", r.User[models.User]().ID).
		FromRoute(r, "scrumTask")
	if db.IsNotFound(err) {
		return workspace, none, auth.DenyAsNotFound()
	}

	return workspace, task, err
}

// ScrumSeries finds one of the user's own repeating tasks. Like a scrum task, it
// is a 404 to everyone else.
func ScrumSeries(r *web.Request) (models.Workspace, models.ScrumSeries, error) {
	var none models.ScrumSeries

	workspace, err := Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return workspace, none, err
	}

	series, err := model.Related[models.ScrumSeries](&workspace, "scrum_series").
		WhereEq("user_id", r.User[models.User]().ID).
		FromRoute(r, "series")
	if db.IsNotFound(err) {
		return workspace, none, auth.DenyAsNotFound()
	}

	return workspace, series, err
}
