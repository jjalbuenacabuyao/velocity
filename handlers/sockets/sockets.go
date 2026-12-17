// Package sockets opens the connection that tells a browser what changes in a
// workspace while it has it open.
package sockets

import (
	"net/http"

	"go.laravel.com/config"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
	"app/services"
)

// Show turns the request into a WebSocket for as long as the browser keeps it.
// The events it carries are the ones that the listeners publish, each to the
// people who may see what it is about.
func Show(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	hub := services.From(r).Hub
	trusted := config.From(r).App.URL

	// The route's timeout is for this answer. The connection outlives it,
	// since the kernel runs what the response wraps once the handler is done.
	return web.WrapHandler(http.HandlerFunc(func(w http.ResponseWriter, hr *http.Request) {
		// A request that isn't a valid handshake from our own origin has been
		// answered with the reason by now, so there's nothing left to do.
		_ = hub.Serve(w, hr, user.ID, workspace.ID, trusted)
	}))(r)
}
