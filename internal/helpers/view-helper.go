package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

func (val *Validator) ValidateViewExist(c context.Context, id string) (domain.View, error) {
	viewID, err := uuid.Parse(id)
	if err != nil {
		return domain.View{}, err
	}

	v, err := val.viewRepo.GetViewByID(c, viewID)
	if err != nil {
		return domain.View{}, err
	}

	return v, nil
}
