package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type TeamMemberRepo struct {
	db *gorm.DB
}

func NewTeamMemberRepo(db *gorm.DB) *TeamMemberRepo {
	return &TeamMemberRepo{
		db: db,
	}
}

// TeamMemberRow is a team member together with their team role (the User fields
// plus the team_user.role, and a computed is_leader kept for the client).
type TeamMemberRow struct {
	domain.User
	Role     domain.TeamRole `json:"role"`
	IsLeader bool            `json:"isLeader"`
}

func (r *TeamMemberRepo) GetTeamMembers(ctx context.Context, teamID uuid.UUID) ([]TeamMemberRow, error) {
	var members []TeamMemberRow

	err := r.db.WithContext(ctx).
		Table("users").
		Select("users.*, team_user.role AS role, (team_user.role = ?) AS is_leader", domain.TeamRoleLead).
		Joins("JOIN team_user ON team_user.user_id = users.id").
		Where("team_user.team_id = ?", teamID).
		Scan(&members).Error
	if err != nil {
		return []TeamMemberRow{}, err
	}

	return members, nil
}

func (r *TeamMemberRepo) GetTeamMemberWithRole(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) (TeamMemberRow, error) {
	var member TeamMemberRow

	err := r.db.WithContext(ctx).
		Table("users").
		Select("users.*, team_user.role AS role, (team_user.role = ?) AS is_leader", domain.TeamRoleLead).
		Joins("JOIN team_user ON team_user.user_id = users.id").
		Where("team_user.team_id = ? AND users.id = ?", teamID, userID).
		Scan(&member).Error
	if err != nil {
		return TeamMemberRow{}, err
	}

	return member, nil
}

func (r *TeamMemberRepo) IsTeamMember(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) (bool, error) {
	var count int64

	err := r.db.WithContext(ctx).
		Table("team_user").
		Where("team_id = ? AND user_id = ?", teamID, userID).
		Count(&count).Error
	if err != nil {
		return false, err
	}

	return count > 0, nil
}

func (r *TeamMemberRepo) GetTeamMemberRole(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) (domain.TeamRole, error) {
	var member domain.TeamUser

	err := r.db.WithContext(ctx).
		Where("team_id = ? AND user_id = ?", teamID, userID).
		First(&member).Error
	if err != nil {
		return "", err
	}

	return member.Role, nil
}

// GetTeamUsersInWorkspace returns the membership rows of the given teams,
// limited to users who are still members of the workspace.
func (r *TeamMemberRepo) GetTeamUsersInWorkspace(ctx context.Context, wID uuid.UUID, teamIDs []uuid.UUID) ([]domain.TeamUser, error) {
	var members []domain.TeamUser

	err := r.db.WithContext(ctx).
		Joins("JOIN workspace_user ON workspace_user.user_id = team_user.user_id").
		Where("team_user.team_id IN ? AND workspace_user.workspace_id = ?", teamIDs, wID).
		Find(&members).Error
	if err != nil {
		return nil, err
	}

	return members, nil
}

func (r *TeamMemberRepo) CountTeamLeads(ctx context.Context, teamID uuid.UUID) (int64, error) {
	var count int64

	err := r.db.WithContext(ctx).
		Table("team_user").
		Where("team_id = ? AND role = ?", teamID, domain.TeamRoleLead).
		Count(&count).Error
	if err != nil {
		return 0, err
	}

	return count, nil
}

func (r *TeamMemberRepo) AddTeamMember(ctx context.Context, teamID uuid.UUID, userID uuid.UUID, role domain.TeamRole) error {
	return r.db.WithContext(ctx).Create(&domain.TeamUser{
		TeamID: teamID,
		UserID: userID,
		Role:   role,
	}).Error
}

func (r *TeamMemberRepo) RemoveTeamMember(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) error {
	return r.db.WithContext(ctx).
		Where("team_id = ? AND user_id = ?", teamID, userID).
		Delete(&domain.TeamUser{}).Error
}

func (r *TeamMemberRepo) SetTeamMemberRole(ctx context.Context, teamID uuid.UUID, userID uuid.UUID, role domain.TeamRole) error {
	return r.db.WithContext(ctx).
		Model(&domain.TeamUser{}).
		Where("team_id = ? AND user_id = ?", teamID, userID).
		Update("role", role).Error
}
