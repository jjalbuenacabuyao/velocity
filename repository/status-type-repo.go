package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetStatusTypeById(ctx context.Context, id uuid.UUID) (models.StatusType, error) {
  s, err := gorm.G[models.StatusType](database.DB).Where("id = ?", id).First(ctx)
  if err != nil {
    return models.StatusType{}, err
  }

  return s, nil
}

func GetStatusTypes(ctx context.Context) ([]models.StatusType, error) {
  stsTypes, err := gorm.G[models.StatusType](database.DB).Find(ctx)
  if err != nil {
    return []models.StatusType{}, err
  }

  return stsTypes, nil
}