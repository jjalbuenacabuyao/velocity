package favorites

import (
	"uuid"

	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	favorites, err := workspace.FavoritesOf(r, r.User[models.User]())
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(favorites)
}

func Store(r *web.Request) *web.Response {
	workspace, kind, id, err := item(r)
	if err != nil {
		return web.Fail(err)
	}

	if err := workspace.AddFavorite(r, r.User[models.User]().ID, kind, id); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

func Destroy(r *web.Request) *web.Response {
	workspace, kind, id, err := item(r)
	if err != nil {
		return web.Fail(err)
	}

	if err := workspace.RemoveFavorite(r, r.User[models.User]().ID, kind, id); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// item finds what the route names and checks that the user may see it.
func item(r *web.Request) (models.Workspace, models.FavoriteType, uuid.UUID, error) {
	switch {
	case r.PathValue("issue") != "":
		workspace, issue, err := access.Issue(r, policies.ViewIssue)

		return workspace, models.FavoriteIssue, issue.ID, err
	case r.PathValue("page") != "":
		workspace, page, err := access.Page(r, policies.ViewPage)

		return workspace, models.FavoritePage, page.ID, err
	case r.PathValue("project") != "":
		workspace, project, err := access.Project(r)

		return workspace, models.FavoriteProject, project.ID, err
	case r.PathValue("sprint") != "":
		workspace, sprint, err := access.Sprint(r, policies.ViewTeam)

		return workspace, models.FavoriteSprint, sprint.ID, err
	}

	workspace, team, err := access.Team(r, policies.ViewTeam)

	return workspace, models.FavoriteTeam, team.ID, err
}
