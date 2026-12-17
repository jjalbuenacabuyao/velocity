package policies

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
)

// ViewPage lets every member read and edit a workspace's page. A team's page is
// for its members and the workspace's admins; to anyone else it's a 404.
func ViewPage(workspace *models.Workspace, page *models.Page) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		_, _, err := pageAccess(ctx, workspace, page, user)

		return err
	}
}

// DeletePage is for the page's author, the workspace's admins and, for a team's
// page, the team's leads.
func DeletePage(workspace *models.Workspace, page *models.Page) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		workspaceRole, teamRole, err := pageAccess(ctx, workspace, page, user)
		if err != nil {
			return err
		}

		isAuthor := page.CreatedByID != nil && *page.CreatedByID == user.ID

		return auth.Allow(isAuthor || workspaceRole == models.RoleAdmin || teamRole == models.TeamRoleLead)
	}
}

// pageAccess returns the user's roles in the workspace and the page's team, or
// a 404 if they may not see the page.
func pageAccess(ctx context.Context, workspace *models.Workspace, page *models.Page, user *models.User) (models.WorkspaceRole, models.TeamRole, error) {
	if page.TeamID != nil {
		return teamAccess(ctx, workspace, &models.Team{ID: *page.TeamID}, user)
	}

	role, err := membership(ctx, workspace, user)

	return role, "", err
}
