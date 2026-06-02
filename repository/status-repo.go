package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetStatusesByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]models.Status, error) {
  statuses, err := gorm.G[models.Status](database.DB).Where("workspace_id = ?", wID).Find(ctx)
  if err != nil {
    return []models.Status{}, err
  }

  return statuses, nil
}