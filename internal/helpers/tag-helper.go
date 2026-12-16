package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

func (val *Validator) ValidateTagExist(c context.Context, id string) (domain.Tag, error) {
	tagID, err := uuid.Parse(id)
	if err != nil {
		return domain.Tag{}, err
	}

	t, err := val.tagRepo.GetTagByID(c, tagID)
	if err != nil {
		return domain.Tag{}, err
	}

	return t, nil
}

// ValidateTagInWorkspace resolves a tag and confirms it belongs to wID,
// returning ErrNotInWorkspace if it does not.
func (val *Validator) ValidateTagInWorkspace(c context.Context, id string, wID uuid.UUID) (domain.Tag, error) {
	t, err := val.ValidateTagExist(c, id)
	if err != nil {
		return domain.Tag{}, err
	}

	if t.WorkspaceID != wID {
		return domain.Tag{}, ErrNotInWorkspace
	}

	return t, nil
}
