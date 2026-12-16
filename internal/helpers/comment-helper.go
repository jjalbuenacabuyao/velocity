package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

func (val *Validator) ValidateCommentExist(c context.Context, id string) (domain.Comment, error) {
	commentID, err := uuid.Parse(id)
	if err != nil {
		return domain.Comment{}, err
	}

	comment, err := val.commentRepo.GetCommentByID(c, commentID)
	if err != nil {
		return domain.Comment{}, err
	}

	return comment, nil
}
