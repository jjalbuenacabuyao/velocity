package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type ViewRepo struct {
	db *gorm.DB
}

func NewViewRepo(db *gorm.DB) *ViewRepo {
	return &ViewRepo{
		db: db,
	}
}

func (r *ViewRepo) GetViewByID(ctx context.Context, id uuid.UUID) (domain.View, error) {
	v, err := gorm.G[domain.View](r.db).Where("id = ?", id).First(ctx)
	if err != nil {
		return domain.View{}, err
	}

	return v, nil
}

func (r *ViewRepo) GetViewsByTeamID(ctx context.Context, teamID uuid.UUID, userID uuid.UUID, viewType string) ([]domain.View, error) {
	query := gorm.G[domain.View](r.db).
		Where("team_id = ? AND (is_private = ? OR created_by_id = ?)", teamID, false, userID)

	if viewType != "" {
		query = query.Where("type = ?", viewType)
	}

	v, err := query.Order("created_at ASC").Find(ctx)
	if err != nil {
		return []domain.View{}, err
	}

	return v, nil
}

func (r *ViewRepo) GetViewsByOwner(ctx context.Context, workspaceID uuid.UUID, userID uuid.UUID, viewType string) ([]domain.View, error) {
	query := gorm.G[domain.View](r.db).
		Where("workspace_id = ? AND team_id IS NULL AND created_by_id = ?", workspaceID, userID)

	if viewType != "" {
		query = query.Where("type = ?", viewType)
	}

	v, err := query.Order("created_at ASC").Find(ctx)
	if err != nil {
		return []domain.View{}, err
	}

	return v, nil
}

func (r *ViewRepo) CreateView(ctx context.Context, v domain.View) (domain.View, error) {
	err := gorm.G[domain.View](r.db).Create(ctx, &v)
	if err != nil {
		return domain.View{}, err
	}

	return v, nil
}

func (r *ViewRepo) UpdateView(ctx context.Context, viewID uuid.UUID, updates map[string]any) (domain.View, error) {
	result := r.db.
		WithContext(ctx).
		Model(&domain.View{}).
		Where("id = ?", viewID).
		Updates(updates)

	if result.Error != nil {
		return domain.View{}, result.Error
	}
	if result.RowsAffected == 0 {
		return domain.View{}, gorm.ErrRecordNotFound
	}

	v, err := r.GetViewByID(ctx, viewID)
	if err != nil {
		return domain.View{}, err
	}

	return v, nil
}

func (r *ViewRepo) DeleteView(ctx context.Context, viewID uuid.UUID) error {
	result := r.db.WithContext(ctx).Delete(&domain.View{}, "id = ?", viewID)
	if result.Error != nil {
		return result.Error
	}

	if result.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}

	return nil
}
