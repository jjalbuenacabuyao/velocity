package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateSprintExist(c context.Context, id string) (models.Sprint, error) {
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

// ValidateSprintInWorkspace resolves a sprint and confirms it belongs to wID,
// returning ErrNotInWorkspace if it does not.
func ValidateSprintInWorkspace(c context.Context, id string, wID uuid.UUID) (models.Sprint, error) {
	s, err := ValidateSprintExist(c, id)
	if err != nil {
		return models.Sprint{}, err
	}

	if s.WorkspaceID != wID {
		return models.Sprint{}, ErrNotInWorkspace
	}

	return s, nil
}
