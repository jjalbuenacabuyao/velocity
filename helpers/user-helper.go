package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateUserExistence(c context.Context, id string) (models.User, error) {
  uID, err := uuid.Parse(id)
  if err != nil {
    return models.User{}, err
  }

  u, err := repo.GetUserByID(c, uID)
  if err != nil {
    return models.User{}, err
  }

  return u, nil
}