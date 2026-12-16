package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

func (val *Validator) ValidateSprintStatusExist(c context.Context, id string) (domain.SprintStatus, error) {
	sprintStatusID, err := uuid.Parse(id)
	if err != nil {
		return domain.SprintStatus{}, err
	}

	s, err := val.sprintStatusRepo.GetSprintStatusByID(c, sprintStatusID)
	if err != nil {
		return domain.SprintStatus{}, err
	}

	return s, nil
}

func (val *Validator) ValidateSprintStatusInWorkspace(c context.Context, id string, wID uuid.UUID) (domain.SprintStatus, error) {
	s, err := val.ValidateSprintStatusExist(c, id)
	if err != nil {
		return domain.SprintStatus{}, err
	}

	if s.WorkspaceID != wID {
		return domain.SprintStatus{}, ErrNotInWorkspace
	}

	return s, nil
}
