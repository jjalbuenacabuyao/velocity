package roadmaps

import (
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

func Show(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	roadmap, err := workspace.Roadmap(r, r.User[models.User]())
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(roadmap)
}
