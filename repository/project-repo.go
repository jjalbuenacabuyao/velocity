package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetProjectsByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]models.Project, error) {
  p, err := gorm.G[models.Project](database.DB).Where("workspace_id = ?", wID).Find(ctx)
  if err != nil {
    return []models.Project{}, err
  }

  return p, nil
}