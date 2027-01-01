package policies

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
)

// ViewPage lets every member read a workspace's page. A team's page is for its
// members and the workspace's admins; to anyone else it's a 404.
func ViewPage(workspace *models.Workspace, page *models.Page) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		_, _, err := pageAccess(ctx, workspace, page, user)

		return err
	}
}

// EditPage lets everyone who may read the page change it, or only its creator,
// admins included, if that's what the page says. Its history is for the same
// people: it has what they took out.
func EditPage(workspace *models.Workspace, page *models.Page) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		if _, _, err := pageAccess(ctx, workspace, page, user); err != nil {
			return err
		}

		return auth.Allow(page.IsEditableBy(user.ID))
	}
}

// ManagePage is for deleting a page and for saying who may edit it. Admins and
// the team's leads can too, or a page would be stuck once its creator left.
func ManagePage(workspace *models.Workspace, page *models.Page) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		workspaceRole, teamRole, err := pageAccess(ctx, workspace, page, user)
		if err != nil {
			return err
		}

		return auth.Allow(page.IsCreator(user.ID) || workspaceRole == models.RoleAdmin || teamRole == models.TeamRoleLead)
	}
}

func pageAccess(ctx context.Context, workspace *models.Workspace, page *models.Page, user *models.User) (models.WorkspaceRole, models.TeamRole, error) {
	if page.TeamID != nil {
		return teamAccess(ctx, workspace, &models.Team{ID: *page.TeamID}, user)
	}

	role, err := membership(ctx, workspace, user)

	return role, "", err
}
