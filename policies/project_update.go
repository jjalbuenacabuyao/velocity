package policies

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
)

// EditProjectUpdate keeps an update's words its author's, as with a comment.
func EditProjectUpdate(update *models.ProjectUpdate) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		if update.CreatedByID != nil && *update.CreatedByID == user.ID {
			return nil
		}

		return auth.Deny("You can only edit your own update")
	}
}

// DeleteProjectUpdate also lets whoever runs the project delete one: the last
// update is what the project's health is taken from.
func DeleteProjectUpdate(workspace *models.Workspace, project *models.Project, update *models.ProjectUpdate) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		if update.CreatedByID != nil && *update.CreatedByID == user.ID {
			return nil
		}

		return ManageProject(workspace, project)(ctx, user)
	}
}
