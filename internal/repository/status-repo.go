package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type StatusRepo struct {
	db *gorm.DB
}

func NewStatusRepo(db *gorm.DB) *StatusRepo {
	return &StatusRepo{
		db: db,
	}
}

func (r *StatusRepo) GetStatusByID(ctx context.Context, id uuid.UUID) (domain.Status, error) {
	s, err := gorm.G[domain.Status](r.db).Where("id = ?", id).First(ctx)
	if err != nil {
		return domain.Status{}, err
	}

	return s, nil
}

func (r *StatusRepo) GetStatusesByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]domain.Status, error) {
	statuses, err := gorm.G[domain.Status](r.db).Where("workspace_id = ?", wID).Order("\"order\" ASC").Find(ctx)
	if err != nil {
		return []domain.Status{}, err
	}

	return statuses, nil
}

func (r *StatusRepo) CreateStatus(ctx context.Context, s domain.Status) (domain.Status, error) {
	err := gorm.G[domain.Status](r.db).Create(ctx, &s)
	if err != nil {
		return domain.Status{}, err
	}

	return s, nil
}

func (r *StatusRepo) UpdateStatus(ctx context.Context, statusId uuid.UUID, updates map[string]any) (domain.Status, error) {
	result := r.db.
		WithContext(ctx).
		Model(&domain.Status{}).
		Where("id = ?", statusId).
		Updates(updates)

	if result.Error != nil {
		return domain.Status{}, result.Error
	}

	if result.RowsAffected == 0 {
		return domain.Status{}, gorm.ErrRecordNotFound
	}

	s, err := r.GetStatusByID(ctx, statusId)
	if err != nil {
		return domain.Status{}, err
	}

	return s, nil
}

func (r *StatusRepo) DeleteStatus(ctx context.Context, statusID uuid.UUID) error {
	_, err := gorm.G[domain.Status](r.db).Where("id = ?", statusID).Delete(ctx)
	if err != nil {
		return err
	}

	return nil
}
