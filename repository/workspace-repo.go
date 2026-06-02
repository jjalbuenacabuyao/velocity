package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetWorkspacesByMemberID(ctx context.Context, userID uuid.UUID) ([]models.Workspace, error) {
	var workspaces []models.Workspace

	err := database.DB.WithContext(ctx).
		Model(&models.Workspace{}).
		Joins("JOIN workspace_user ON workspace_user.workspace_id = workspaces.id").
		Where("workspace_user.user_id = ?", userID).
		Find(&workspaces).Error

	if err != nil {
		return []models.Workspace{}, err
	}

	return workspaces, nil
}

func GetMembersByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]models.User, error) {
	var members []models.User

	err := database.DB.WithContext(ctx).
		Model(&models.User{}).
		Joins("JOIN workspace_user ON workspace_user.user_id = users.id").
		Where("workspace_user.workspace_id = ?", wID).
		Find(&members).Error

	if err != nil {
		return []models.User{}, err
	}

	return members, nil
}

func CreateWorkspace(ctx context.Context, workspace models.Workspace, creator models.User) (models.Workspace, error) {
	workspace.Members = append(workspace.Members, creator)
	workspace.CreatedByID = creator.ID

	err := gorm.G[models.Workspace](database.DB).Create(ctx, &workspace)
	if err != nil {
		return models.Workspace{}, err
	}

	return workspace, nil
}
