package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type WorkspaceRepo struct {
	db *gorm.DB
}

func NewWorkspaceRepo(db *gorm.DB) *WorkspaceRepo {
	return &WorkspaceRepo{
		db: db,
	}
}

func (r *WorkspaceRepo) GetWorkspaceById(ctx context.Context, id uuid.UUID) (domain.Workspace, error) {
	w, err := gorm.G[domain.Workspace](r.db).Where("id = ?", id).First(ctx)
	if err != nil {
		return domain.Workspace{}, err
	}

	return w, nil
}

func (r *WorkspaceRepo) GetWorkspacesByMemberID(ctx context.Context, userID uuid.UUID) ([]domain.Workspace, error) {
	var workspaces []domain.Workspace

	err := r.db.WithContext(ctx).
		Model(&domain.Workspace{}).
		Joins("JOIN workspace_user ON workspace_user.workspace_id = workspaces.id").
		Where("workspace_user.user_id = ?", userID).
		Find(&workspaces).Error

	if err != nil {
		return []domain.Workspace{}, err
	}

	return workspaces, nil
}

func (r *WorkspaceRepo) CreateWorkspace(ctx context.Context, workspace domain.Workspace) (domain.Workspace, error) {
	err := gorm.G[domain.Workspace](r.db).Create(ctx, &workspace)
	if err != nil {
		return domain.Workspace{}, err
	}

	return workspace, nil
}

func (r *WorkspaceRepo) UpdateWorkspace(ctx context.Context, id uuid.UUID, updates map[string]any) (domain.Workspace, error) {
	result := r.db.
		WithContext(ctx).
		Model(&domain.Workspace{}).
		Where("id = ?", id).
		Updates(updates)

	if result.Error != nil {
		return domain.Workspace{}, result.Error
	}

	if result.RowsAffected == 0 {
		return domain.Workspace{}, gorm.ErrRecordNotFound
	}

	return r.GetWorkspaceById(ctx, id)
}

func (r *WorkspaceRepo) DeleteWorkspace(ctx context.Context, workspaceID uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		children := []any{
			&domain.Issue{},
			&domain.Team{},
			&domain.Status{},
			&domain.SprintStatus{},
			&domain.PriorityLevel{},
			&domain.Tag{},
			&domain.Project{},
			&domain.Sprint{},
			&domain.View{},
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

		result := tx.Where("id = ?", workspaceID).Delete(&domain.Workspace{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}

		return nil
	})
}

// HardPurgeWorkspaceTx permanently removes a workspace and everything in it
// inside an existing transaction.
func HardPurgeWorkspaceTx(tx *gorm.DB, workspaceID uuid.UUID) error {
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

	// The order follows the foreign keys: projects reference teams, and sprints
	// reference sprint statuses.
	children := []any{
		&domain.Project{},
		&domain.Sprint{},
		&domain.View{},
		&domain.Team{},
		&domain.Status{},
		&domain.SprintStatus{},
		&domain.PriorityLevel{},
		&domain.Tag{},
	}
	for _, child := range children {
		// A fresh Unscoped() each time: a reused handle would send every delete to
		// the first model's table.
		if err := tx.Unscoped().Where("workspace_id = ?", workspaceID).Delete(child).Error; err != nil {
			return err
		}
	}

	if err := tx.Exec("DELETE FROM workspace_user WHERE workspace_id = ?", workspaceID).Error; err != nil {
		return err
	}

	return tx.Unscoped().Where("id = ?", workspaceID).Delete(&domain.Workspace{}).Error
}
