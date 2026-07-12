package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetPriorityLevelByID(ctx context.Context, id uuid.UUID) (models.PriorityLevel, error) {
  pl, err := gorm.G[models.PriorityLevel](database.DB).Where("id = ?", id).First(ctx)
  if err != nil {
    return models.PriorityLevel{}, err
  }

  return pl, nil
}

func GetPriorityLevelsByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]models.PriorityLevel, error) {
  priorityLevels, err := gorm.G[models.PriorityLevel](database.DB).Where("workspace_id = ?", wID).Order("\"order\" ASC").Find(ctx)
  if err != nil {
    return []models.PriorityLevel{}, err
  }

  return priorityLevels, nil
}

func CreatePriorityLevel(ctx context.Context, pl models.PriorityLevel) (models.PriorityLevel, error) {
  err := gorm.G[models.PriorityLevel](database.DB).Create(ctx, &pl)
  if err != nil {
    return models.PriorityLevel{}, err
  }

  return pl, err
}

func UpdatePriorityLevel(ctx context.Context, plID uuid.UUID, updates map[string]any) (models.PriorityLevel, error) {
  result := database.DB.
    WithContext(ctx).
    Model(&models.PriorityLevel{}).
    Where("id = ?", plID).
    Updates(updates)

  if result.Error != nil {
    return models.PriorityLevel{}, nil
  }

  if result.RowsAffected == 0 {
		return models.PriorityLevel{}, gorm.ErrRecordNotFound
	}

	pl, err := GetPriorityLevelByID(ctx, plID)
	if err != nil {
		return models.PriorityLevel{}, err
	}

	return pl, nil
}

func DeletePriorityLevel(ctx context.Context, plID uuid.UUID) (error) {
  _, err := gorm.G[models.PriorityLevel](database.DB).Where("id = ?", plID).Delete(ctx)
  if err != nil {
    return err
  }

  return nil
}