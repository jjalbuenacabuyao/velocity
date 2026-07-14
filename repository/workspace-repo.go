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

func UpdateWorkspace(ctx context.Context, id uuid.UUID, updates map[string]any) (models.Workspace, error) {
	result := database.DB.
		WithContext(ctx).
		Model(&models.Workspace{}).
		Where("id = ?", id).
		Updates(updates)

	if result.Error != nil {
		return models.Workspace{}, result.Error
	}

	if result.RowsAffected == 0 {
		return models.Workspace{}, gorm.ErrRecordNotFound
	}

	return GetWorkspaceById(ctx, id)
}

// DeleteWorkspace soft-deletes a workspace together with all of its
// workspace-scoped children, in a single transaction. The workspace and its
// children all embed Base (soft-delete), so they drop out of every query once
// deleted_at is set. Membership rows in workspace_user are intentionally left
// intact.
func DeleteWorkspace(ctx context.Context, workspaceID uuid.UUID) error {
	return database.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		children := []any{
			&models.Issue{},
			&models.Team{},
			&models.Status{},
			&models.SprintStatus{},
			&models.PriorityLevel{},
			&models.Tag{},
			&models.Project{},
			&models.Sprint{},
			&models.View{},
		}

		for _, child := range children {
			if err := tx.Where("workspace_id = ?", workspaceID).Delete(child).Error; err != nil {
				return err
			}
		}

		result := tx.Where("id = ?", workspaceID).Delete(&models.Workspace{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}

		return nil
	})
}
