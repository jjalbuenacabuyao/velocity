package spa

import (
	"net/http"
	"path"

	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	if r.Is("api", "api/*") || path.Ext(r.URL.Path) != "" {
		return web.Abort(http.StatusNotFound)
	}

	return web.File("public/index.html")
}
