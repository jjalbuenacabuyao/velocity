package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetProjectById(ctx context.Context, id uuid.UUID) (models.Project, error) {
  p, err := gorm.G[models.Project](database.DB).Where("id = ?", id).First(ctx)
  if err != nil {
    return models.Project{}, err
  }

  return p, nil
}

func GetProjectsByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]models.Project, error) {
  p, err := gorm.G[models.Project](database.DB).Where("workspace_id = ?", wID).Find(ctx)
  if err != nil {
    return []models.Project{}, err
  }

  return p, nil
}

func CreateProject(ctx context.Context, p models.Project) (models.Project, error) {
  err := gorm.G[models.Project](database.DB).Create(ctx, &p)
  if err != nil {
    return models.Project{}, err
  }

  return p, nil
}

func UpdateProject(ctx context.Context, projectID uuid.UUID, updates map[string]any) (models.Project, error) {
  result := database.DB.
    WithContext(ctx).
    Model(&models.Project{}).
    Where("id = ?", projectID).
    Updates(updates)

  if result.Error != nil {
    return models.Project{}, result.Error
  }
  if result.RowsAffected == 0 {
    return models.Project{}, gorm.ErrRecordNotFound
  }

  p, err := GetProjectById(ctx, projectID)
  if err != nil {
    return models.Project{}, err
  }

  return p, nil
}

func DeleteProject(ctx context.Context, projectID uuid.UUID) error {
  _, err := gorm.G[models.Project](database.DB).Where("id = ?", projectID).Delete(ctx)
  if err != nil {
    return err
  }

  return nil
}