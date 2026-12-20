// Package features holds the application's feature flags.
package features

import (
	"context"

	"go.laravel.com/feature"

	"app/models"
)

// Assistant is off for everyone until assistant:enable turns it on for them.
var Assistant = feature.Define("assistant", func(context.Context, *models.User) (bool, error) {
	return false, nil
})

var All = []feature.Definition{Assistant}
