// Package services builds the application's own services.
package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/gemini"
)

type Services struct {
	Gemini *gemini.Client
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		Gemini: gemini.New(
			env.String("GEMINI_API_KEY"),
			env.String("GEMINI_MODEL", "gemini-3.5-flash-lite"),
			env.String("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com"),
		),
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
