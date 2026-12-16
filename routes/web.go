package routes

import (
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/middleware"
	"go.laravel.com/routing"

	"app/handlers/currentuser"
	"app/handlers/registrations"
	"app/handlers/sessions"
	"app/handlers/spa"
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
	})

	route.Fallback(spa.Show)
}
