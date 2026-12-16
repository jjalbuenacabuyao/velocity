package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

func (val *Validator) ValidateProjectExist(c context.Context, pID string) (domain.Project, error) {
	uuid, err := uuid.Parse(pID)
	if err != nil {
		return domain.Project{}, err
	}

	p, err := val.projectRepo.GetProjectById(c, uuid)
	if err != nil {
		return domain.Project{}, err
	}

	return p, nil
}

func (val *Validator) ValidateProjectInWorkspace(c context.Context, pID string, wID uuid.UUID) (domain.Project, error) {
	p, err := val.ValidateProjectExist(c, pID)
	if err != nil {
		return domain.Project{}, err
	}

	if p.WorkspaceID != wID {
		return domain.Project{}, ErrNotInWorkspace
	}

	return p, nil
}
