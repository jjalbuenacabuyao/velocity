package routes

import (
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/middleware"
	"go.laravel.com/routing"

	"app/handlers/currentuser"
	"app/handlers/members"
	"app/handlers/myworkspaces"
	"app/handlers/prioritylevels"
	"app/handlers/registrations"
	"app/handlers/sessions"
	"app/handlers/spa"
	"app/handlers/sprintstatuses"
	"app/handlers/statuses"
	"app/handlers/tags"
	"app/handlers/workspaces"
)

// Web holds the JSON API as well as the Angular fallback: only web routes get
// the session and CSRF protection that cookie sign-in needs.
func Web(route *routing.Router, cfg *config.Config) {
	api := route.Prefix("/api")

	api.Post("/register", registrations.Store).
		Middleware(middleware.ThrottlePerMinute(10).WithBucket("register"))
	api.Post("/login", sessions.Store)

	api.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
		route.Post("/logout", sessions.Destroy)
		route.Get("/me", currentuser.Show)
		route.Get("/me/workspaces", myworkspaces.Index)

		route.Resource("workspaces", routing.Resource{
			Store:     workspaces.Store,
			Show:      workspaces.Show,
			Update:    workspaces.Update,
			Destroy:   workspaces.Destroy,
			Parameter: "workspace",
		})
		workspaceRoutes(route.Prefix("/workspaces/{workspace}"))
	})

	route.Fallback(spa.Show)
}

// workspaceRoutes registers what lives inside one workspace.
func workspaceRoutes(route *routing.Router) {
	route.Resource("members", routing.Resource{
		Index:     members.Index,
		Store:     members.Store,
		Update:    members.Update,
		Destroy:   members.Destroy,
		Parameter: "user",
	})
	route.Resource("statuses", routing.Resource{
		Index:     statuses.Index,
		Store:     statuses.Store,
		Update:    statuses.Update,
		Destroy:   statuses.Destroy,
		Parameter: "status",
	})
	route.Resource("sprint-statuses", routing.Resource{
		Index:     sprintstatuses.Index,
		Store:     sprintstatuses.Store,
		Update:    sprintstatuses.Update,
		Destroy:   sprintstatuses.Destroy,
		Parameter: "sprintStatus",
	})
	route.Resource("priority-levels", routing.Resource{
		Index:     prioritylevels.Index,
		Store:     prioritylevels.Store,
		Update:    prioritylevels.Update,
		Destroy:   prioritylevels.Destroy,
		Parameter: "priorityLevel",
	})
	route.Resource("tags", routing.Resource{
		Index:     tags.Index,
		Store:     tags.Store,
		Update:    tags.Update,
		Destroy:   tags.Destroy,
		Parameter: "tag",
	})
}
