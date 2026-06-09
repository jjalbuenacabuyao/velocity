package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateProjectExistence(c context.Context, pID string) (models.Project, error) {
  uuid, err := uuid.Parse(pID)
  if err != nil {
    return models.Project{}, err
  }

  p, err := repo.GetProjectById(c, uuid)
  if err != nil {
    return models.Project{}, err
  }

  return p, nil
}