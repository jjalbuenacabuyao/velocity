package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateCommentExistence(c context.Context, id string) (models.Comment, error) {
	commentID, err := uuid.Parse(id)
	if err != nil {
		return models.Comment{}, err
	}

	comment, err := repo.GetCommentByID(c, commentID)
	if err != nil {
		return models.Comment{}, err
	}

	return comment, nil
}
