package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateSprintStatusExistence(c context.Context, id string) (models.SprintStatus, error) {
	sprintStatusID, err := uuid.Parse(id)
	if err != nil {
		return models.SprintStatus{}, err
	}

	s, err := repo.GetSprintStatusByID(c, sprintStatusID)
	if err != nil {
		return models.SprintStatus{}, err
	}

	return s, nil
}
