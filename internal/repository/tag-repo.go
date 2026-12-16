package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type TagRepo struct {
	db *gorm.DB
}

func NewTagRepo(db *gorm.DB) *TagRepo {
	return &TagRepo{
		db: db,
	}
}

func (r *TagRepo) GetTagByID(ctx context.Context, id uuid.UUID) (domain.Tag, error) {
	t, err := gorm.G[domain.Tag](r.db).Where("id = ?", id).First(ctx)
	if err != nil {
		return domain.Tag{}, err
	}

	return t, nil
}

func (r *TagRepo) CreateTag(ctx context.Context, t domain.Tag) (domain.Tag, error) {
	err := gorm.G[domain.Tag](r.db).Create(ctx, &t)
	if err != nil {
		return domain.Tag{}, err
	}

	return t, nil
}

func (r *TagRepo) UpdateTag(ctx context.Context, tagID uuid.UUID, updates map[string]any) (domain.Tag, error) {
	result := r.db.
		WithContext(ctx).
		Model(&domain.Tag{}).
		Where("id = ?", tagID).
		Updates(updates)
	if result.Error != nil {
		return domain.Tag{}, result.Error
	}
	if result.RowsAffected == 0 {
		return domain.Tag{}, gorm.ErrRecordNotFound
	}

	t, err := r.GetTagByID(ctx, tagID)
	if err != nil {
		return domain.Tag{}, err
	}

	return t, nil
}

func (r *TagRepo) DeleteTag(ctx context.Context, tagID uuid.UUID) error {
	_, err := gorm.G[domain.Tag](r.db).Where("id = ?", tagID).Delete(ctx)
	if err != nil {
		return err
	}

	return nil
}

func (r *TagRepo) GetTagsByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]domain.Tag, error) {
	t, err := gorm.G[domain.Tag](r.db).Where("workspace_id = ?", wID).Find(ctx)
	if err != nil {
		return []domain.Tag{}, err
	}

	return t, nil
}

func (r *TagRepo) GetTagsByWorkspaceIDAndIDs(ctx context.Context, wID uuid.UUID, ids []uuid.UUID) ([]domain.Tag, error) {
	if len(ids) == 0 {
		return []domain.Tag{}, nil
	}

	t, err := gorm.G[domain.Tag](r.db).
		Where("workspace_id = ? AND id IN ?", wID, ids).
		Find(ctx)
	if err != nil {
		return []domain.Tag{}, err
	}

	return t, nil
}
