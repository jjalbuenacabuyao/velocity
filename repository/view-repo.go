package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetViewByID(ctx context.Context, id uuid.UUID) (models.View, error) {
	v, err := gorm.G[models.View](database.DB).Where("id = ?", id).First(ctx)
	if err != nil {
		return models.View{}, err
	}

	return v, nil
}

func GetViewsByTeamID(ctx context.Context, teamID uuid.UUID, userID uuid.UUID, viewType string) ([]models.View, error) {
	query := gorm.G[models.View](database.DB).
		Where("team_id = ? AND (is_private = ? OR created_by_id = ?)", teamID, false, userID)

	if viewType != "" {
		query = query.Where("type = ?", viewType)
	}

	v, err := query.Order("created_at ASC").Find(ctx)
	if err != nil {
		return []models.View{}, err
	}

	return v, nil
}

func GetViewsByOwner(ctx context.Context, workspaceID uuid.UUID, userID uuid.UUID, viewType string) ([]models.View, error) {
	query := gorm.G[models.View](database.DB).
		Where("workspace_id = ? AND team_id IS NULL AND created_by_id = ?", workspaceID, userID)

	if viewType != "" {
		query = query.Where("type = ?", viewType)
	}

	v, err := query.Order("created_at ASC").Find(ctx)
	if err != nil {
		return []models.View{}, err
	}

	return v, nil
}

func CreateView(ctx context.Context, v models.View) (models.View, error) {
	err := gorm.G[models.View](database.DB).Create(ctx, &v)
	if err != nil {
		return models.View{}, err
	}

	return v, nil
}

func UpdateView(ctx context.Context, viewID uuid.UUID, updates map[string]any) (models.View, error) {
	result := database.DB.
		WithContext(ctx).
		Model(&models.View{}).
		Where("id = ?", viewID).
		Updates(updates)

	if result.Error != nil {
		return models.View{}, result.Error
	}
	if result.RowsAffected == 0 {
		return models.View{}, gorm.ErrRecordNotFound
	}

	v, err := GetViewByID(ctx, viewID)
	if err != nil {
		return models.View{}, err
	}

	return v, nil
}

func DeleteView(ctx context.Context, viewID uuid.UUID) error {
	result := database.DB.WithContext(ctx).Delete(&models.View{}, "id = ?", viewID)
	if result.Error != nil {
		return result.Error
	}

	if result.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}

	return nil
}
