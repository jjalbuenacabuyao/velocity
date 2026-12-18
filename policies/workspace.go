package policies

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
)

// ViewWorkspace lets members read a workspace and everything configured in it.
// Anyone else gets a 404, so they can't tell whether the workspace exists.
func ViewWorkspace(workspace *models.Workspace) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		_, err := membership(ctx, workspace, user)

		return err
	}
}

func ManageWorkspace(workspace *models.Workspace) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		role, err := membership(ctx, workspace, user)
		if err != nil {
			return err
		}

		return auth.Allow(role == models.RoleAdmin)
	}
}

func membership(ctx context.Context, workspace *models.Workspace, user *models.User) (models.WorkspaceRole, error) {
	role, err := workspace.RoleOf(ctx, user.ID)
	if err != nil {
		return "", err
	}
	if role == "" {
		return "", auth.DenyAsNotFound()
	}

	return role, nil
}
