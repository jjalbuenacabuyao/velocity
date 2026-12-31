package policies

import (
	"context"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/db"

	"app/models"
)

// ViewScrumsheet lets people see the scrumsheets that Workspace.ScrumsheetOwners
// finds for them. Any other is a 404, as if that person weren't there. Only its
// owner may change one, which access.ScrumTask sees to.
func ViewScrumsheet(workspace *models.Workspace, ownerID uuid.UUID) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		if _, err := membership(ctx, workspace, user); err != nil {
			return err
		}

		owners, err := workspace.ScrumsheetOwners(ctx, user)
		if err != nil {
			return err
		}
		if _, err := owners.Find(ctx, ownerID); db.IsNotFound(err) {
			return auth.DenyAsNotFound()
		} else if err != nil {
			return err
		}

		return nil
	}
}
