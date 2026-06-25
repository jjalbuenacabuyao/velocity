package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetStatusByID(ctx context.Context, id uuid.UUID) (models.Status, error) {
	s, err := gorm.G[models.Status](database.DB).Where("id = ?", id).First(ctx)
	if err != nil {
		return models.Status{}, err
	}

	return s, nil
}

func GetStatusesByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]models.Status, error) {
	statuses, err := gorm.G[models.Status](database.DB).Where("workspace_id = ?", wID).Find(ctx)
	if err != nil {
		return []models.Status{}, err
	}

	return statuses, nil
}

func CreateStatus(ctx context.Context, s models.Status) (models.Status, error) {
	err := gorm.G[models.Status](database.DB).Create(ctx, &s)
	if err != nil {
		return models.Status{}, err
	}

	return s, nil
}

func UpdateStatus(ctx context.Context, statusId uuid.UUID, updates map[string]any) (models.Status, error) {
	if len(updates) == 0 {
		return GetStatusByID(ctx, statusId)
	}

	result := database.DB.
		WithContext(ctx).
		Model(&models.Status{}).
		Where("id = ?", statusId).
		Updates(updates)

	if result.Error != nil {
		return models.Status{}, result.Error
	}

	if result.RowsAffected == 0 {
		return models.Status{}, gorm.ErrRecordNotFound
	}

	s, err := GetStatusByID(ctx, statusId)
	if err != nil {
		return models.Status{}, err
	}

	return s, nil
}

func DeleteStatus(ctx context.Context, statusID uuid.UUID) error {
	_, err := gorm.G[models.Status](database.DB).Where("id = ?", statusID).Delete(ctx)
	if err != nil {
		return err
	}

	return nil
}
