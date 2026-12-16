package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

func (val *Validator) ValidatePriorityLevelExist(c context.Context, id string) (domain.PriorityLevel, error) {
	priorityID, err := uuid.Parse(id)
	if err != nil {
		return domain.PriorityLevel{}, err
	}

	pl, err := val.priorityLevelRepo.GetPriorityLevelByID(c, priorityID)
	if err != nil {
		return domain.PriorityLevel{}, err
	}

	return pl, nil
}

func (val *Validator) ValidatePriorityLevelInWorkspace(c context.Context, id string, wID uuid.UUID) (domain.PriorityLevel, error) {
	pl, err := val.ValidatePriorityLevelExist(c, id)
	if err != nil {
		return domain.PriorityLevel{}, err
	}

	if pl.WorkspaceID != wID {
		return domain.PriorityLevel{}, ErrNotInWorkspace
	}

	return pl, nil
}
