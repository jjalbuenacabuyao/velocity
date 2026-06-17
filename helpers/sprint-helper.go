package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateSprintExistence(c context.Context, id string) (models.Sprint, error) {
	sprintID, err := uuid.Parse(id)
	if err != nil {
		return models.Sprint{}, err
	}

	s, err := repo.GetSprintByID(c, sprintID)
	if err != nil {
		return models.Sprint{}, err
	}

	return s, nil
}
