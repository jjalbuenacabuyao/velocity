package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

func (val *Validator) ValidateSprintExist(c context.Context, id string) (domain.Sprint, error) {
	sprintID, err := uuid.Parse(id)
	if err != nil {
		return domain.Sprint{}, err
	}

	s, err := val.sprintRepo.GetSprintByID(c, sprintID)
	if err != nil {
		return domain.Sprint{}, err
	}

	return s, nil
}

func (val *Validator) ValidateSprintInWorkspace(c context.Context, id string, wID uuid.UUID) (domain.Sprint, error) {
	s, err := val.ValidateSprintExist(c, id)
	if err != nil {
		return domain.Sprint{}, err
	}

	if s.WorkspaceID != wID {
		return domain.Sprint{}, ErrNotInWorkspace
	}

	return s, nil
}
