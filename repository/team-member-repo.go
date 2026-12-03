package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
)

// TeamMemberRow is a team member together with their team role (the User fields
// plus the team_user.role, and a computed is_leader kept for the client).
type TeamMemberRow struct {
	models.User
	Role     models.TeamRole `json:"role"`
	IsLeader bool            `json:"isLeader"`
}

func GetTeamMembers(ctx context.Context, teamID uuid.UUID) ([]TeamMemberRow, error) {
	var members []TeamMemberRow

	err := database.DB.WithContext(ctx).
		Table("users").
		Select("users.*, team_user.role AS role, (team_user.role = ?) AS is_leader", models.TeamRoleLead).
		Joins("JOIN team_user ON team_user.user_id = users.id").
		Where("team_user.team_id = ?", teamID).
		Scan(&members).Error
	if err != nil {
		return []TeamMemberRow{}, err
	}

	return members, nil
}

func GetTeamMemberWithRole(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) (TeamMemberRow, error) {
	var member TeamMemberRow

	err := database.DB.WithContext(ctx).
		Table("users").
		Select("users.*, team_user.role AS role, (team_user.role = ?) AS is_leader", models.TeamRoleLead).
		Joins("JOIN team_user ON team_user.user_id = users.id").
		Where("team_user.team_id = ? AND users.id = ?", teamID, userID).
		Scan(&member).Error
	if err != nil {
		return TeamMemberRow{}, err
	}

	return member, nil
}

func IsTeamMember(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) (bool, error) {
	var count int64

	err := database.DB.WithContext(ctx).
		Table("team_user").
		Where("team_id = ? AND user_id = ?", teamID, userID).
		Count(&count).Error
	if err != nil {
		return false, err
	}

	return count > 0, nil
}

func GetTeamMemberRole(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) (models.TeamRole, error) {
	var member models.TeamUser

	err := database.DB.WithContext(ctx).
		Where("team_id = ? AND user_id = ?", teamID, userID).
		First(&member).Error
	if err != nil {
		return "", err
	}

	return member.Role, nil
}

// GetTeamUsersInWorkspace returns the membership rows of the given teams,
// limited to users who are still members of the workspace.
func GetTeamUsersInWorkspace(ctx context.Context, wID uuid.UUID, teamIDs []uuid.UUID) ([]models.TeamUser, error) {
	var members []models.TeamUser

	err := database.DB.WithContext(ctx).
		Joins("JOIN workspace_user ON workspace_user.user_id = team_user.user_id").
		Where("team_user.team_id IN ? AND workspace_user.workspace_id = ?", teamIDs, wID).
		Find(&members).Error
	if err != nil {
		return nil, err
	}

	return members, nil
}

func CountTeamLeads(ctx context.Context, teamID uuid.UUID) (int64, error) {
	var count int64

	err := database.DB.WithContext(ctx).
		Table("team_user").
		Where("team_id = ? AND role = ?", teamID, models.TeamRoleLead).
		Count(&count).Error
	if err != nil {
		return 0, err
	}

	return count, nil
}

func AddTeamMember(ctx context.Context, teamID uuid.UUID, userID uuid.UUID, role models.TeamRole) error {
	return database.DB.WithContext(ctx).Create(&models.TeamUser{
		TeamID: teamID,
		UserID: userID,
		Role:   role,
	}).Error
}

func RemoveTeamMember(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) error {
	return database.DB.WithContext(ctx).
		Where("team_id = ? AND user_id = ?", teamID, userID).
		Delete(&models.TeamUser{}).Error
}

func SetTeamMemberRole(ctx context.Context, teamID uuid.UUID, userID uuid.UUID, role models.TeamRole) error {
	return database.DB.WithContext(ctx).
		Model(&models.TeamUser{}).
		Where("team_id = ? AND user_id = ?", teamID, userID).
		Update("role", role).Error
}
