package policies

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
)

// OwnComment keeps a comment's words its author's: not even the workspace's
// admins may change or delete it. action is the refusal's verb.
func OwnComment(comment *models.Comment, action string) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		if comment.CreatedByID != nil && *comment.CreatedByID == user.ID {
			return nil
		}

		return auth.Deny("You can only " + action + " your own comment")
	}
}
