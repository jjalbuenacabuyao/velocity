package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidatePriorityLevelExist(c context.Context, id string) (models.PriorityLevel, error) {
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

// ValidatePriorityLevelInWorkspace resolves a priority level and confirms it
// belongs to wID, returning ErrNotInWorkspace if it does not.
func ValidatePriorityLevelInWorkspace(c context.Context, id string, wID uuid.UUID) (models.PriorityLevel, error) {
	pl, err := ValidatePriorityLevelExist(c, id)
	if err != nil {
		return models.PriorityLevel{}, err
	}

	if pl.WorkspaceID != wID {
		return models.PriorityLevel{}, ErrNotInWorkspace
	}

	return pl, nil
}
