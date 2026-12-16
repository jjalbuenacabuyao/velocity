package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

func (val *Validator) ValidateUserExist(c context.Context, id string) (domain.User, error) {
	uID, err := uuid.Parse(id)
	if err != nil {
		return domain.User{}, err
	}

	u, err := val.userRepo.GetUserByID(c, uID)
	if err != nil {
		return domain.User{}, err
	}

	return u, nil
}
