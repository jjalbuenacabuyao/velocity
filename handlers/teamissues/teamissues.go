// Package teamissues lists a team's issues all at once.
package teamissues

import (
	"go.laravel.com/db"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

// Index lists every top-level issue of the team that the user may see.
func Index(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	role, err := workspace.RoleOf(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}
	visibility, err := workspace.VisibilityFor(r, user, role)
	if err != nil {
		return web.Fail(err)
	}

	issues, err := visibility.Scope(db.Table("issues").
		WhereEq("issues.team_id", team.ID).
		WhereNull("issues.parent_issue_id")).
		OrderBy("issues.created_at").
		OrderBy("issues.id").
		Get[models.Issue](r)
	if err != nil {
		return web.Fail(err)
	}

	described, err := models.DescribeIssues(r, issues)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described)
}
