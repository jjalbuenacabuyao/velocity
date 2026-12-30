package search

import (
	"strings"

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

	term := strings.TrimSpace(r.URL.Query().Get("search"))
	if term == "" {
		return web.JSON([]models.SearchResult{})
	}

	results, err := workspace.Search(r, r.User[models.User](), term)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(results)
}
