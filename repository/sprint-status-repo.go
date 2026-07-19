package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetSprintStatusByID(ctx context.Context, id uuid.UUID) (models.SprintStatus, error) {
	s, err := gorm.G[models.SprintStatus](database.DB).Where("id = ?", id).First(ctx)
	if err != nil {
		return models.SprintStatus{}, err
	}

	return s, nil
}

func GetSprintStatusesByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]models.SprintStatus, error) {
	sprintStatuses, err := gorm.G[models.SprintStatus](database.DB).Where("workspace_id = ?", wID).Order("\"order\" ASC").Find(ctx)
	if err != nil {
		return []models.SprintStatus{}, err
	}

	return sprintStatuses, nil
}

// GetFirstSprintStatusByType returns the earliest-created sprint status of the
// given type in a workspace — used to pick the default (Draft) status when a
// sprint is created without one.
func GetFirstSprintStatusByType(ctx context.Context, wID uuid.UUID, sprintStatusType models.SprintStatusType) (models.SprintStatus, error) {
	s, err := gorm.G[models.SprintStatus](database.DB).
		Where("workspace_id = ? AND sprint_status_type = ?", wID, sprintStatusType).
		Order("created_at ASC").
		First(ctx)
	if err != nil {
		return models.SprintStatus{}, err
	}

	return s, nil
}

func CreateSprintStatus(ctx context.Context, s models.SprintStatus) (models.SprintStatus, error) {
	err := gorm.G[models.SprintStatus](database.DB).Create(ctx, &s)
	if err != nil {
		return models.SprintStatus{}, err
	}

	return s, nil
}

func UpdateSprintStatus(ctx context.Context, sprintStatusID uuid.UUID, updates map[string]any) (models.SprintStatus, error) {
	result := database.DB.
		WithContext(ctx).
		Model(&models.SprintStatus{}).
		Where("id = ?", sprintStatusID).
		Updates(updates)

	if result.Error != nil {
		return models.SprintStatus{}, result.Error
	}

	if result.RowsAffected == 0 {
		return models.SprintStatus{}, gorm.ErrRecordNotFound
	}

	s, err := GetSprintStatusByID(ctx, sprintStatusID)
	if err != nil {
		return models.SprintStatus{}, err
	}

	return s, nil
}

func DeleteSprintStatus(ctx context.Context, sprintStatusID uuid.UUID) error {
	_, err := gorm.G[models.SprintStatus](database.DB).Where("id = ?", sprintStatusID).Delete(ctx)
	if err != nil {
		return err
	}

	return nil
}
