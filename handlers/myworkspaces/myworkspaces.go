package myworkspaces

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

// Index lists the workspaces the caller belongs to, oldest first.
func Index(r *web.Request) *web.Response {
	workspaces, err := model.Related[models.Workspace](r.User[models.User](), "workspaces").
		OrderBy("workspaces.created_at").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(workspaces)
}
