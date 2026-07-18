package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	viewmodels "github.com/jjalbuenacabuyao/velocity/view-models"
	"gorm.io/gorm"
)

func GetSprintByID(ctx context.Context, id uuid.UUID) (models.Sprint, error) {
	s, err := gorm.G[models.Sprint](database.DB).Where("id = ?", id).First(ctx)
	if err != nil {
		return models.Sprint{}, err
	}

	return s, nil
}

func GetSprintsByTeamID(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) ([]models.Sprint, error) {
	var sprints []models.Sprint

	err := database.DB.WithContext(ctx).
		Model(&models.Sprint{}).
		Joins("LEFT JOIN sprint_statuses ON sprint_statuses.id = sprints.sprint_status_id AND sprint_statuses.deleted_at IS NULL").
		Where("sprints.team_id = ?", teamID).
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

func GetSprintsWithDoneAndIssueCountByTeamID(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) ([]viewmodels.SprintWithDoneAndIssueCount, error) {
	var sprints []viewmodels.SprintWithDoneAndIssueCount

	// Task counts are per-sprint (issues.sprint_id), so each sprint reads its own
	// progress; done is bucketed by the issue's status type.
	const sprintIssueCountsSelect = `sprints.*,
	(SELECT COUNT(*)
	   FROM issues
	  WHERE issues.sprint_id = sprints.id
	    AND issues.deleted_at IS NULL) AS issue_count,
	(SELECT COUNT(*)
	   FROM issues
	   JOIN statuses ON statuses.id = issues.status_id
	    AND statuses.deleted_at IS NULL
	  WHERE issues.sprint_id = sprints.id
	    AND issues.deleted_at IS NULL
	    AND statuses.status_type = ?) AS done_issue_count`

	err := database.DB.WithContext(ctx).
		Model(&models.Sprint{}).
		Select(sprintIssueCountsSelect, models.StatusTypeDone).
		Joins("LEFT JOIN sprint_statuses ON sprint_statuses.id = sprints.sprint_status_id AND sprint_statuses.deleted_at IS NULL").
		Where("sprints.team_id = ?", teamID).
		Where(
			"(sprints.sprint_status_id IS NULL OR sprint_statuses.sprint_status_type <> ? OR sprints.created_by_id = ?)",
			models.SprintStatusTypeDraft, userID,
		).
		Order("sprints.created_at ASC").
		Find(&sprints).Error
	if err != nil {
		return []viewmodels.SprintWithDoneAndIssueCount{}, err
	}

	for i := range sprints {
		sprints[i].DonePercentage = donePercentage(
			sprints[i].DoneIssueCount,
			sprints[i].IssueCount,
		)
	}

	return sprints, nil
}

func TeamHasActiveSprintExcept(ctx context.Context, teamID uuid.UUID, excludeID uuid.UUID) (bool, error) {
	var count int64
	err := database.DB.WithContext(ctx).
		Model(&models.Sprint{}).
		Joins("JOIN sprint_statuses ON sprint_statuses.id = sprints.sprint_status_id AND sprint_statuses.deleted_at IS NULL").
		Where("sprints.team_id = ?", teamID).
		Where("sprints.id <> ?", excludeID).
		Where("sprint_statuses.sprint_status_type = ?", models.SprintStatusTypeActive).
		Count(&count).Error
	if err != nil {
		return false, err
	}

	return count > 0, nil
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
