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

// GetWorkspaceForMember returns the workspace together with uID's role in it,
// or gorm.ErrRecordNotFound if the workspace is missing, soft-deleted, or uID
// isn't a member.
func GetWorkspaceForMember(ctx context.Context, wID uuid.UUID, uID uuid.UUID) (models.Workspace, models.WorkspaceRole, error) {
	var row struct {
		models.Workspace
		Role models.WorkspaceRole
	}

	err := database.DB.WithContext(ctx).
		Model(&models.Workspace{}).
		Select("workspaces.*, workspace_user.role AS role").
		Joins("JOIN workspace_user ON workspace_user.workspace_id = workspaces.id").
		Where("workspaces.id = ? AND workspace_user.user_id = ?", wID, uID).
		First(&row).Error
	if err != nil {
		return models.Workspace{}, "", err
	}

	return row.Workspace, row.Role, nil
}

type memberRoleCacheKey struct{}

type cachedMemberRole struct {
	workspaceID uuid.UUID
	userID      uuid.UUID
	role        models.WorkspaceRole
}

// WithMemberRole returns ctx remembering that uID holds role in wID, so
// GetMemberRole answers for exactly that pair without a query for the rest of
// the request. Only pass a role just read from the database (the
// WorkspaceMember middleware does, for the caller); lookups of anyone else's
// role still go to the database.
func WithMemberRole(ctx context.Context, wID uuid.UUID, uID uuid.UUID, role models.WorkspaceRole) context.Context {
	return context.WithValue(ctx, memberRoleCacheKey{}, cachedMemberRole{workspaceID: wID, userID: uID, role: role})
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
	if cached, ok := ctx.Value(memberRoleCacheKey{}).(cachedMemberRole); ok && cached.workspaceID == wID && cached.userID == uID {
		return cached.role, nil
	}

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

func GetAdminIDs(ctx context.Context, wID uuid.UUID) ([]uuid.UUID, error) {
	var ids []uuid.UUID

	err := database.DB.WithContext(ctx).
		Table("workspace_user").
		Where("workspace_id = ? AND role = ?", wID, models.WorkspaceRoleAdmin).
		Pluck("user_id", &ids).Error
	if err != nil {
		return nil, err
	}

	return ids, nil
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
