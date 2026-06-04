package repo

import (
	"context"

	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetStatusTypes(ctx context.Context) ([]models.StatusType, error) {
  stsTypes, err := gorm.G[models.StatusType](database.DB).Find(ctx)
  if err != nil {
    return []models.StatusType{}, err
  }

  return stsTypes, nil
}