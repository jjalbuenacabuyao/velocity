package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/realtime"
)

type Services struct {
	// Hub pushes changes to the browsers that have a workspace open.
	Hub *realtime.Hub
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{Hub: realtime.NewHub()}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
