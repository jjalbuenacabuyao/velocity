package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateStatusExistence(c context.Context, id string) (models.Status, error) {
  statusID, err := uuid.Parse(id)
  if err != nil {
    return models.Status{}, err
  }

  s, err := repo.GetStatusByID(c, statusID)
  if err != nil {
    return models.Status{}, err
  }

  return s, nil
}