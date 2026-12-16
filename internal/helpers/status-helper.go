package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

func (val *Validator) ValidateStatusExist(c context.Context, id string) (domain.Status, error) {
	statusID, err := uuid.Parse(id)
	if err != nil {
		return domain.Status{}, err
	}

	s, err := val.statusRepo.GetStatusByID(c, statusID)
	if err != nil {
		return domain.Status{}, err
	}

	return s, nil
}

func (val *Validator) ValidateStatusInWorkspace(c context.Context, id string, wID uuid.UUID) (domain.Status, error) {
	s, err := val.ValidateStatusExist(c, id)
	if err != nil {
		return domain.Status{}, err
	}

	if s.WorkspaceID != wID {
		return domain.Status{}, ErrNotInWorkspace
	}

	return s, nil
}
