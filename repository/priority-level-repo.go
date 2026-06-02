package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetPriorityLevelsByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]models.PriorityLevel, error) {
  priorityLevels, err := gorm.G[models.PriorityLevel](database.DB).Where("workspace_id = ?", wID).Find(ctx)
  if err != nil {
    return []models.PriorityLevel{}, err
  }

  return priorityLevels, nil
}