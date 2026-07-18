package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

// UserCanManageProjectTeam reports whether the user may create or modify a
// project that belongs to teamID. Workspace admins always may; otherwise the
// user must be the lead of that team (so a team lead can only manage projects
// of a team they lead).
func UserCanManageProjectTeam(ctx context.Context, wID, userID, teamID uuid.UUID) (bool, error) {
	role, err := repo.GetMemberRole(ctx, wID, userID)
	if err != nil {
		return false, err
	}
	if role == models.WorkspaceRoleAdmin {
		return true, nil
	}

	teamRoles, err := repo.GetTeamRolesForUser(ctx, wID, userID)
	if err != nil {
		return false, err
	}

	return teamRoles[teamID] == models.TeamRoleLead, nil
}
