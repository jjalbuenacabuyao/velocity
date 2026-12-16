package myteams

import (
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
)

// Index lists the caller's teams in a workspace. Admins aren't bounded by
// teams, so theirs are all of them.
func Index(r *web.Request) *web.Response {
	workspace, role, err := access.WorkspaceQuery(r)
	if err != nil {
		return web.Fail(err)
	}

	teams, err := workspace.TeamsFor(r, r.User[models.User](), role)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(teams)
}
