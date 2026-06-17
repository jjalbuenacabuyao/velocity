package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetTagsByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]models.Tag, error) {
	t, err := gorm.G[models.Tag](database.DB).Where("workspace_id = ?", wID).Find(ctx)
	if err != nil {
		return []models.Tag{}, err
	}

	return t, nil
}

func GetTagsByWorkspaceIDAndIDs(ctx context.Context, wID uuid.UUID, ids []uuid.UUID) ([]models.Tag, error) {
	if len(ids) == 0 {
		return []models.Tag{}, nil
	}

	t, err := gorm.G[models.Tag](database.DB).
		Where("workspace_id = ? AND id IN ?", wID, ids).
		Find(ctx)
	if err != nil {
		return []models.Tag{}, err
	}

	return t, nil
}
