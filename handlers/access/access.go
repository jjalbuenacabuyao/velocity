// Package access finds the records a route names and checks that the user may
// use them.
package access

import (
	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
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
