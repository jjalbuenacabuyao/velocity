package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

// UserCanManageProjectTeam reports whether the user may create or modify a
// project that belongs to teamID. 
func (perm *Permissions) UserCanManageProjectTeam(ctx context.Context, wID, userID, teamID uuid.UUID) (bool, error) {
	role, err := perm.workspaceMemberRepo.GetMemberRole(ctx, wID, userID)
	if err != nil {
		return false, err
	}
	if role == domain.WorkspaceRoleAdmin {
		return true, nil
	}

	teamRoles, err := perm.teamRepo.GetTeamRolesForUser(ctx, wID, userID)
	if err != nil {
		return false, err
	}

	return teamRoles[teamID] == domain.TeamRoleLead, nil
}
