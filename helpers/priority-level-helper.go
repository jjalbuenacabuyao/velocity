package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidatePriorityLevelExistence(c context.Context, id string) (models.PriorityLevel, error) {
  priorityID, err := uuid.Parse(id)
	if err != nil {
		return models.PriorityLevel{}, err
	}

  pl, err := repo.GetPriorityLevelByID(c, priorityID)
	if err != nil {
		return models.PriorityLevel{}, err
	}

  return pl, nil
}