package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetSprintByID(ctx context.Context, id uuid.UUID) (models.Sprint, error) {
	s, err := gorm.G[models.Sprint](database.DB).Where("id = ?", id).First(ctx)
	if err != nil {
		return models.Sprint{}, err
	}

	return s, nil
}
