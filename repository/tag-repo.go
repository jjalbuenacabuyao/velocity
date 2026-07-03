package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetTagByID(ctx context.Context, id uuid.UUID) (models.Tag, error) {
	t, err := gorm.G[models.Tag](database.DB).Where("id = ?", id).First(ctx)
	if err != nil {
		return models.Tag{}, err
	}

	return t, nil
}

func CreateTag(ctx context.Context, t models.Tag) (models.Tag, error) {
	err := gorm.G[models.Tag](database.DB).Create(ctx, &t)
	if err != nil {
		return models.Tag{}, err
	}

	return t, nil
}

func UpdateTag(ctx context.Context, tagID uuid.UUID, updates map[string]any) (models.Tag, error) {
	result := database.DB.
		WithContext(ctx).
		Model(&models.Tag{}).
		Where("id = ?", tagID).
		Updates(updates)
	if result.Error != nil {
		return models.Tag{}, result.Error
	}
	if result.RowsAffected == 0 {
		return models.Tag{}, gorm.ErrRecordNotFound
	}

	t, err := GetTagByID(ctx, tagID)
	if err != nil {
		return models.Tag{}, err
	}

	return t, nil
}

func DeleteTag(ctx context.Context, tagID uuid.UUID) error {
	_, err := gorm.G[models.Tag](database.DB).Where("id = ?", tagID).Delete(ctx)
	if err != nil {
		return err
	}

	return nil
}

func GetTagsByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]models.Tag, error) {
	t, err := gorm.G[models.Tag](database.DB).Where("workspace_id = ?", wID).Find(ctx)
	if err != nil {
		return []models.Tag{}, err
	}

	return t, nil
}

func GetTagsByWorkspaceIDAndIDs(ctx context.Context, wID uuid.UUID, ids []uuid.UUID) ([]models.Tag, error) {
	if len(ids) == 0 {
		return []models.Tag{}, nil
	}

	t, err := gorm.G[models.Tag](database.DB).
		Where("workspace_id = ? AND id IN ?", wID, ids).
		Find(ctx)
	if err != nil {
		return []models.Tag{}, err
	}

	return t, nil
}
