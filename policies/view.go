package policies

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
)

// OwnView lets only its creator change or delete a view. Someone else's
// private view answers 404, as if it weren't there.
func OwnView(view *models.View) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		switch {
		case view.CreatedByID == user.ID:
			return nil
		case view.IsPrivate:
			return auth.DenyAsNotFound()
		}

		return auth.Deny("Only the creator can modify this view")
	}
}
