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

// GetSprintsByWorkspaceID returns a workspace's sprints, hiding sprints whose
// status is of type Draft from everyone except the sprint's creator.
func GetSprintsByWorkspaceID(ctx context.Context, wID uuid.UUID, userID uuid.UUID) ([]models.Sprint, error) {
	var sprints []models.Sprint

	err := database.DB.WithContext(ctx).
		Model(&models.Sprint{}).
		Joins("LEFT JOIN sprint_statuses ON sprint_statuses.id = sprints.sprint_status_id AND sprint_statuses.deleted_at IS NULL").
		Where("sprints.workspace_id = ?", wID).
		Where(
			"(sprints.sprint_status_id IS NULL OR sprint_statuses.sprint_status_type <> ? OR sprints.created_by_id = ?)",
			models.SprintStatusTypeDraft, userID,
		).
		Order("sprints.created_at ASC").
		Find(&sprints).Error
	if err != nil {
		return []models.Sprint{}, err
	}

	return sprints, nil
}

func CreateSprint(ctx context.Context, s models.Sprint) (models.Sprint, error) {
	err := gorm.G[models.Sprint](database.DB).Create(ctx, &s)
	if err != nil {
		return models.Sprint{}, err
	}

	return s, nil
}

func UpdateSprint(ctx context.Context, sprintID uuid.UUID, updates map[string]any) (models.Sprint, error) {
	result := database.DB.
		WithContext(ctx).
		Model(&models.Sprint{}).
		Where("id = ?", sprintID).
		Updates(updates)

	if result.Error != nil {
		return models.Sprint{}, result.Error
	}
	if result.RowsAffected == 0 {
		return models.Sprint{}, gorm.ErrRecordNotFound
	}

	s, err := GetSprintByID(ctx, sprintID)
	if err != nil {
		return models.Sprint{}, err
	}

	return s, nil
}

func DeleteSprint(ctx context.Context, sprintID uuid.UUID) error {
	return database.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		err := tx.Model(&models.Issue{}).
			Where("sprint_id = ?", sprintID).
			Update("sprint_id", nil).Error
		if err != nil {
			return err
		}

		result := tx.Delete(&models.Sprint{}, "id = ?", sprintID)
		if result.Error != nil {
			return result.Error
		}

		if result.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}

		return nil
	})
}
