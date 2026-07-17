package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
)

// WorkspaceMemberRow is a workspace member together with their role in that
// workspace (the User fields plus the joined workspace_user.role).
type WorkspaceMemberRow struct {
	models.User
	Role models.WorkspaceRole `json:"role"`
}

func GetWorkspaceForMember(ctx context.Context, wID uuid.UUID, uID uuid.UUID) (models.Workspace, error) {
	var w models.Workspace

	err := database.DB.WithContext(ctx).
		Model(&models.Workspace{}).
		Joins("JOIN workspace_user ON workspace_user.workspace_id = workspaces.id").
		Where("workspaces.id = ? AND workspace_user.user_id = ?", wID, uID).
		First(&w).Error
	if err != nil {
		return models.Workspace{}, err
	}

	return w, nil
}

func GetWorkspaceMembersWithRoles(ctx context.Context, wID uuid.UUID) ([]WorkspaceMemberRow, error) {
	var members []WorkspaceMemberRow

	err := database.DB.WithContext(ctx).
		Model(&models.User{}).
		Select("users.*, workspace_user.role AS role").
		Joins("JOIN workspace_user ON workspace_user.user_id = users.id").
		Where("workspace_user.workspace_id = ?", wID).
		Find(&members).Error
	if err != nil {
		return []WorkspaceMemberRow{}, err
	}

	return members, nil
}

func GetMemberWithRole(ctx context.Context, wID uuid.UUID, uID uuid.UUID) (WorkspaceMemberRow, error) {
	var member WorkspaceMemberRow

	err := database.DB.WithContext(ctx).
		Model(&models.User{}).
		Select("users.*, workspace_user.role AS role").
		Joins("JOIN workspace_user ON workspace_user.user_id = users.id").
		Where("workspace_user.workspace_id = ? AND users.id = ?", wID, uID).
		First(&member).Error
	if err != nil {
		return WorkspaceMemberRow{}, err
	}

	return member, nil
}

func GetMemberRole(ctx context.Context, wID uuid.UUID, uID uuid.UUID) (models.WorkspaceRole, error) {
	var role models.WorkspaceRole

	err := database.DB.WithContext(ctx).
		Table("workspace_user").
		Select("role").
		Where("workspace_id = ? AND user_id = ?", wID, uID).
		Scan(&role).Error
	if err != nil {
		return "", err
	}

	return role, nil
}

func IsUserWorkspaceMember(ctx context.Context, wID uuid.UUID, uID uuid.UUID) (bool, error) {
	var count int64

	err := database.DB.WithContext(ctx).
		Table("workspace_user").
		Where("workspace_id = ? AND user_id = ?", wID, uID).
		Count(&count).Error
	if err != nil {
		return false, err
	}

	return count > 0, nil
}

func CountAdmins(ctx context.Context, wID uuid.UUID) (int64, error) {
	var count int64

	err := database.DB.WithContext(ctx).
		Table("workspace_user").
		Where("workspace_id = ? AND role = ?", wID, models.WorkspaceRoleAdmin).
		Count(&count).Error
	if err != nil {
		return 0, err
	}

	return count, nil
}

func AddMember(ctx context.Context, wID uuid.UUID, uID uuid.UUID, role models.WorkspaceRole) error {
	return database.DB.WithContext(ctx).
		Create(&models.WorkspaceUser{
			WorkspaceID: wID,
			UserID:      uID,
			Role:        role,
		}).Error
}

func SetMemberRole(ctx context.Context, wID uuid.UUID, uID uuid.UUID, role models.WorkspaceRole) error {
	return database.DB.WithContext(ctx).
		Table("workspace_user").
		Where("workspace_id = ? AND user_id = ?", wID, uID).
		Update("role", role).Error
}

func RemoveMember(ctx context.Context, wID uuid.UUID, uID uuid.UUID) error {
	return database.DB.WithContext(ctx).
		Where("workspace_id = ? AND user_id = ?", wID, uID).
		Delete(&models.WorkspaceUser{}).Error
}
