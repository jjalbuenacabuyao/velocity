package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateTagExistence(c context.Context, id string) (models.Tag, error) {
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
