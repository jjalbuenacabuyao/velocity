package spa

import (
	"net/http"
	"path"

	"go.laravel.com/web"
)

// Show serves the built Angular app for any page without a route of its own,
// so that reloading a deep link works.
func Show(r *web.Request) *web.Response {
	if r.Is("api", "api/*") || path.Ext(r.URL.Path) != "" {
		return web.Abort(http.StatusNotFound)
	}

	return web.File("public/index.html")
}
