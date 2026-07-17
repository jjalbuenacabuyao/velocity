package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateTagExist(c context.Context, id string) (models.Tag, error) {
	tagID, err := uuid.Parse(id)
	if err != nil {
		return models.Tag{}, err
	}

	t, err := repo.GetTagByID(c, tagID)
	if err != nil {
		return models.Tag{}, err
	}

	return t, nil
}

// ValidateTagInWorkspace resolves a tag and confirms it belongs to wID,
// returning ErrNotInWorkspace if it does not.
func ValidateTagInWorkspace(c context.Context, id string, wID uuid.UUID) (models.Tag, error) {
	t, err := ValidateTagExist(c, id)
	if err != nil {
		return models.Tag{}, err
	}

	if t.WorkspaceID != wID {
		return models.Tag{}, ErrNotInWorkspace
	}

	return t, nil
}
