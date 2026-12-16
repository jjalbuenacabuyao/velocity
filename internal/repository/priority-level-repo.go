package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type PriorityLevelRepo struct {
	db *gorm.DB
}

func NewPriorityLevelRepo(db *gorm.DB) *PriorityLevelRepo {
	return &PriorityLevelRepo{
		db: db,
	}
}

func (r *PriorityLevelRepo) GetPriorityLevelByID(ctx context.Context, id uuid.UUID) (domain.PriorityLevel, error) {
	pl, err := gorm.G[domain.PriorityLevel](r.db).Where("id = ?", id).First(ctx)
	if err != nil {
		return domain.PriorityLevel{}, err
	}

	return pl, nil
}

func (r *PriorityLevelRepo) GetPriorityLevelsByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]domain.PriorityLevel, error) {
	priorityLevels, err := gorm.G[domain.PriorityLevel](r.db).Where("workspace_id = ?", wID).Order("\"order\" ASC").Find(ctx)
	if err != nil {
		return []domain.PriorityLevel{}, err
	}

	return priorityLevels, nil
}

func (r *PriorityLevelRepo) CreatePriorityLevel(ctx context.Context, pl domain.PriorityLevel) (domain.PriorityLevel, error) {
	err := gorm.G[domain.PriorityLevel](r.db).Create(ctx, &pl)
	if err != nil {
		return domain.PriorityLevel{}, err
	}

	return pl, err
}

func (r *PriorityLevelRepo) UpdatePriorityLevel(ctx context.Context, plID uuid.UUID, updates map[string]any) (domain.PriorityLevel, error) {
	result := r.db.
		WithContext(ctx).
		Model(&domain.PriorityLevel{}).
		Where("id = ?", plID).
		Updates(updates)

	if result.Error != nil {
		return domain.PriorityLevel{}, nil
	}

	if result.RowsAffected == 0 {
		return domain.PriorityLevel{}, gorm.ErrRecordNotFound
	}

	pl, err := r.GetPriorityLevelByID(ctx, plID)
	if err != nil {
		return domain.PriorityLevel{}, err
	}

	return pl, nil
}

func (r *PriorityLevelRepo) DeletePriorityLevel(ctx context.Context, plID uuid.UUID) error {
	_, err := gorm.G[domain.PriorityLevel](r.db).Where("id = ?", plID).Delete(ctx)
	if err != nil {
		return err
	}

	return nil
}
