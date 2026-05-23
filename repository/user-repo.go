package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetUserByID(ctx context.Context, id uuid.UUID) (models.User, error) {
  user, err := gorm.G[models.User](database.DB).First(ctx)
  if err != nil {
    return models.User{}, err
  }

  return user, nil
}

func CreateUser(ctx context.Context, user models.User) (models.User, error) {
  err := gorm.G[models.User](database.DB).Create(ctx, &user)
  if err != nil {
    return models.User{}, err
  }

  return user, nil
}