// Package access finds the records a route names and checks that the user may
// use them.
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

// Workspace returns the workspace in the route if the user passes the ability
// on it. Call it before doing anything else with the request.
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

// Team returns the workspace and team in the route if the user passes the
// ability on them. A team is only found inside its own workspace.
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

// Issue returns the workspace and issue in the route if the user passes the
// ability on them. An issue is only found inside its own workspace.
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

// WorkspaceQuery is for the /me endpoints, which name the workspace in the
// workspaceId query parameter. It returns the workspace's ID and the user's
// role in it.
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

// Project returns the workspace and the project in the route. Every member of
// a workspace may see its projects; changing one is for policies.ManageProject.
func Project(r *web.Request) (models.Workspace, models.Project, error) {
	var none models.Project

	workspace, err := Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return workspace, none, err
	}

	project, err := model.Related[models.Project](&workspace, "projects").FromRoute(r, "project")

	return workspace, project, err
}

// Page returns the workspace and page in the route if the user passes the
// ability on them. A page is only found inside its own workspace.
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
