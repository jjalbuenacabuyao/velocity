package policies

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
)

// ViewTeam lets a team's members, and the workspace's admins, see the team.
// Anyone else gets a 404, so they can't tell whether it exists.
func ViewTeam(workspace *models.Workspace, team *models.Team) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		_, _, err := teamAccess(ctx, workspace, team, user)

		return err
	}
}

func ManageTeam(workspace *models.Workspace, team *models.Team) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		workspaceRole, teamRole, err := teamAccess(ctx, workspace, team, user)
		if err != nil {
			return err
		}

		return auth.Allow(workspaceRole == models.RoleAdmin || teamRole == models.TeamRoleLead)
	}
}

// ViewReports leaves out reporters: the numbers count all of the team's issues,
// and they may only see their own.
func ViewReports(workspace *models.Workspace, team *models.Team) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		workspaceRole, teamRole, err := teamAccess(ctx, workspace, team, user)
		if err != nil {
			return err
		}

		return auth.Allow(workspaceRole == models.RoleAdmin || teamRole != models.TeamRoleReporter)
	}
}

func DeleteTeam(workspace *models.Workspace, team *models.Team) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		workspaceRole, _, err := teamAccess(ctx, workspace, team, user)
		if err != nil {
			return err
		}

		return auth.Allow(workspaceRole == models.RoleAdmin)
	}
}

// teamAccess returns the user's roles in the workspace and the team, or a 404
// if they may not see the team. The team role is "" for an admin who isn't in it.
func teamAccess(ctx context.Context, workspace *models.Workspace, team *models.Team, user *models.User) (models.WorkspaceRole, models.TeamRole, error) {
	workspaceRole, err := membership(ctx, workspace, user)
	if err != nil {
		return "", "", err
	}

	teamRole, err := team.RoleOf(ctx, user.ID)
	if err != nil {
		return "", "", err
	}
	if teamRole == "" && workspaceRole != models.RoleAdmin {
		return "", "", auth.DenyAsNotFound()
	}

	return workspaceRole, teamRole, nil
}

// ManageProject covers changing and deleting a project, which its team's leads
// and the workspace's admins may do. Every member may see it, so others are
// refused with a 403.
func ManageProject(workspace *models.Workspace, project *models.Project) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		role, err := membership(ctx, workspace, user)
		if err != nil || role == models.RoleAdmin {
			return err
		}

		team := models.Team{ID: project.TeamID}
		teamRole, err := team.RoleOf(ctx, user.ID)
		if err != nil {
			return err
		}

		return auth.Allow(teamRole == models.TeamRoleLead)
	}
}
