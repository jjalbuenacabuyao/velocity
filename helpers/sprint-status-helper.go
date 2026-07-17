package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateSprintStatusExist(c context.Context, id string) (models.SprintStatus, error) {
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

// ValidateSprintStatusInWorkspace resolves a sprint status and confirms it
// belongs to wID, returning ErrNotInWorkspace if it does not.
func ValidateSprintStatusInWorkspace(c context.Context, id string, wID uuid.UUID) (models.SprintStatus, error) {
	s, err := ValidateSprintStatusExist(c, id)
	if err != nil {
		return models.SprintStatus{}, err
	}

	if s.WorkspaceID != wID {
		return models.SprintStatus{}, ErrNotInWorkspace
	}

	return s, nil
}
