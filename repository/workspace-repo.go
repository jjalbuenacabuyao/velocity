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

		// Raw SQL: workspace_user is a bare join table with no model to Delete.
		if err := tx.Exec("DELETE FROM workspace_user WHERE workspace_id = ?", workspaceID).Error; err != nil {
			return err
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

// HardPurgeWorkspaceTx permanently removes a workspace and everything beneath it
// inside an existing transaction. Unlike DeleteWorkspace (a soft delete that
// leaves rows in place), this physically deletes rows, so it must also clear the
// many2many join tables (team_user, and issue_tag/issue_blocker via
// HardDeleteIssuesTx) whose foreign keys would otherwise block the delete. Used
// when a user hard-deletes their account and the workspaces they own must go with
// it.
func HardPurgeWorkspaceTx(tx *gorm.DB, workspaceID uuid.UUID) error {
	u := tx.Unscoped()

	if err := HardDeleteIssuesTx(tx, "workspace_id = ?", workspaceID); err != nil {
		return err
	}

	// Detach members from this workspace's teams before the teams are removed.
	if err := tx.Exec(
		"DELETE FROM team_user WHERE team_id IN (SELECT id FROM teams WHERE workspace_id = ?)",
		workspaceID,
	).Error; err != nil {
		return err
	}

	children := []any{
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
		if err := u.Where("workspace_id = ?", workspaceID).Delete(child).Error; err != nil {
			return err
		}
	}

	if err := tx.Exec("DELETE FROM workspace_user WHERE workspace_id = ?", workspaceID).Error; err != nil {
		return err
	}

	return u.Where("id = ?", workspaceID).Delete(&models.Workspace{}).Error
}
