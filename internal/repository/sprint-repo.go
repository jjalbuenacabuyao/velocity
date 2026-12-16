package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	viewmodels "github.com/jjalbuenacabuyao/velocity/internal/view-models"
	"gorm.io/gorm"
)

type SprintRepo struct {
	db *gorm.DB
}

func NewSprintRepo(db *gorm.DB) *SprintRepo {
	return &SprintRepo{
		db: db,
	}
}

func (r *SprintRepo) GetSprintByID(ctx context.Context, id uuid.UUID) (domain.Sprint, error) {
	s, err := gorm.G[domain.Sprint](r.db).Where("id = ?", id).First(ctx)
	if err != nil {
		return domain.Sprint{}, err
	}

	return s, nil
}

func (r *SprintRepo) GetSprintsByTeamID(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) ([]domain.Sprint, error) {
	var sprints []domain.Sprint

	err := r.db.WithContext(ctx).
		Model(&domain.Sprint{}).
		Joins("LEFT JOIN sprint_statuses ON sprint_statuses.id = sprints.sprint_status_id AND sprint_statuses.deleted_at IS NULL").
		Where("sprints.team_id = ?", teamID).
		Where(
			"(sprints.sprint_status_id IS NULL OR sprint_statuses.sprint_status_type <> ? OR sprints.created_by_id = ?)",
			domain.SprintStatusTypeDraft, userID,
		).
		Order("sprints.created_at ASC").
		Find(&sprints).Error
	if err != nil {
		return []domain.Sprint{}, err
	}

	return sprints, nil
}

func (r *SprintRepo) GetSprintsWithDoneAndIssueCountByTeamID(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) ([]viewmodels.SprintWithDoneAndIssueCount, error) {
	var sprints []viewmodels.SprintWithDoneAndIssueCount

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

	err := r.db.WithContext(ctx).
		Model(&domain.Sprint{}).
		Select(sprintIssueCountsSelect, domain.StatusTypeDone).
		Joins("LEFT JOIN sprint_statuses ON sprint_statuses.id = sprints.sprint_status_id AND sprint_statuses.deleted_at IS NULL").
		Where("sprints.team_id = ?", teamID).
		Where(
			"(sprints.sprint_status_id IS NULL OR sprint_statuses.sprint_status_type <> ? OR sprints.created_by_id = ?)",
			domain.SprintStatusTypeDraft, userID,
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

func (r *SprintRepo) TeamHasActiveSprintExcept(ctx context.Context, teamID uuid.UUID, excludeID uuid.UUID) (bool, error) {
	var count int64
	err := r.db.WithContext(ctx).
		Model(&domain.Sprint{}).
		Joins("JOIN sprint_statuses ON sprint_statuses.id = sprints.sprint_status_id AND sprint_statuses.deleted_at IS NULL").
		Where("sprints.team_id = ?", teamID).
		Where("sprints.id <> ?", excludeID).
		Where("sprint_statuses.sprint_status_type = ?", domain.SprintStatusTypeActive).
		Count(&count).Error
	if err != nil {
		return false, err
	}

	return count > 0, nil
}

func (r *SprintRepo) CreateSprint(ctx context.Context, s domain.Sprint) (domain.Sprint, error) {
	err := gorm.G[domain.Sprint](r.db).Create(ctx, &s)
	if err != nil {
		return domain.Sprint{}, err
	}

	return s, nil
}

func (r *SprintRepo) UpdateSprint(ctx context.Context, sprintID uuid.UUID, updates map[string]any) (domain.Sprint, error) {
	result := r.db.
		WithContext(ctx).
		Model(&domain.Sprint{}).
		Where("id = ?", sprintID).
		Updates(updates)

	if result.Error != nil {
		return domain.Sprint{}, result.Error
	}
	if result.RowsAffected == 0 {
		return domain.Sprint{}, gorm.ErrRecordNotFound
	}

	s, err := r.GetSprintByID(ctx, sprintID)
	if err != nil {
		return domain.Sprint{}, err
	}

	return s, nil
}

func (r *SprintRepo) DeleteSprint(ctx context.Context, sprintID uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		err := tx.Model(&domain.Issue{}).
			Where("sprint_id = ?", sprintID).
			Update("sprint_id", nil).Error
		if err != nil {
			return err
		}

		result := tx.Delete(&domain.Sprint{}, "id = ?", sprintID)
		if result.Error != nil {
			return result.Error
		}

		if result.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}

		return nil
	})
}
