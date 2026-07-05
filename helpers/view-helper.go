package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateViewExistence(c context.Context, id string) (models.View, error) {
	viewID, err := uuid.Parse(id)
	if err != nil {
		return models.View{}, err
	}

	v, err := repo.GetViewByID(c, viewID)
	if err != nil {
		return models.View{}, err
	}

	return v, nil
}
