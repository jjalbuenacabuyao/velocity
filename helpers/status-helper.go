package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateStatusExist(c context.Context, id string) (models.Status, error) {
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

// ValidateStatusInWorkspace resolves a status and confirms it belongs to wID,
// returning ErrNotInWorkspace if it does not.
func ValidateStatusInWorkspace(c context.Context, id string, wID uuid.UUID) (models.Status, error) {
	s, err := ValidateStatusExist(c, id)
	if err != nil {
		return models.Status{}, err
	}

	if s.WorkspaceID != wID {
		return models.Status{}, ErrNotInWorkspace
	}

	return s, nil
}
