package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateProjectExist(c context.Context, pID string) (models.Project, error) {
	uuid, err := uuid.Parse(pID)
	if err != nil {
		return models.Project{}, err
	}

	p, err := repo.GetProjectById(c, uuid)
	if err != nil {
		return models.Project{}, err
	}

	return p, nil
}

// ValidateProjectInWorkspace resolves a project and confirms it belongs to wID,
// returning ErrNotInWorkspace if it does not.
func ValidateProjectInWorkspace(c context.Context, pID string, wID uuid.UUID) (models.Project, error) {
	p, err := ValidateProjectExist(c, pID)
	if err != nil {
		return models.Project{}, err
	}

	if p.WorkspaceID != wID {
		return models.Project{}, ErrNotInWorkspace
	}

	return p, nil
}
