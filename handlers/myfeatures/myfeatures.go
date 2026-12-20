package myfeatures

import (
	"go.laravel.com/feature"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	flags, err := feature.For(r.User[models.User]()).All(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(flags)
}
