// Package teampages lists and creates one team's pages. A single page is read
// and changed through the workspace's pages.
package teampages

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/handlers/pages"
	"app/models"
	"app/policies"
)

func Index(r *web.Request) *web.Response {
	_, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	return pages.List(r, model.Related[models.Page](&team, "pages").WhereEq("team_id", team.ID))
}

func Store(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	return pages.Create(r, &workspace, &team.ID)
}
