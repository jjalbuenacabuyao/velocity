package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetWorkspaceById(ctx context.Context, id uuid.UUID) (models.Workspace, error) {
	w, err := gorm.G[models.Workspace](database.DB).Where("id = ?", id).First(ctx)
	if err != nil {
		return models.Workspace{}, err
	}

	return w, nil
}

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

func CreateWorkspace(ctx context.Context, workspace models.Workspace) (models.Workspace, error) {
	err := gorm.G[models.Workspace](database.DB).Create(ctx, &workspace)
	if err != nil {
		return models.Workspace{}, err
	}

	return workspace, nil
}
