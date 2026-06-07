package validators

import (
	"context"

	"github.com/go-playground/validator/v10"
	"github.com/google/uuid"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

var ValidPriorityLevelID validator.Func = func(fl validator.FieldLevel) bool {
	id, ok := fl.Field().Interface().(string)
	if !ok || id == "" {
		return false
	}

	priorityID, err := uuid.Parse(id)
	if err != nil {
		return false
	}

	c := context.Background()
	_, err = repo.GetPriorityLevelByID(c, priorityID)
	if err != nil {
		return false
	}

	return true
}