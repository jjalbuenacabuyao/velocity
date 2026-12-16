package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type SprintStatusRepo struct {
	db *gorm.DB
}

func NewSprintStatusRepo(db *gorm.DB) *SprintStatusRepo {
	return &SprintStatusRepo{
		db: db,
	}
}

func (r *SprintStatusRepo) GetSprintStatusByID(ctx context.Context, id uuid.UUID) (domain.SprintStatus, error) {
	s, err := gorm.G[domain.SprintStatus](r.db).Where("id = ?", id).First(ctx)
	if err != nil {
		return domain.SprintStatus{}, err
	}

	return s, nil
}

func (r *SprintStatusRepo) GetSprintStatusesByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]domain.SprintStatus, error) {
	sprintStatuses, err := gorm.G[domain.SprintStatus](r.db).Where("workspace_id = ?", wID).Order("\"order\" ASC").Find(ctx)
	if err != nil {
		return []domain.SprintStatus{}, err
	}

	return sprintStatuses, nil
}

func (r *SprintStatusRepo) GetFirstSprintStatusByType(ctx context.Context, wID uuid.UUID, sprintStatusType domain.SprintStatusType) (domain.SprintStatus, error) {
	s, err := gorm.G[domain.SprintStatus](r.db).
		Where("workspace_id = ? AND sprint_status_type = ?", wID, sprintStatusType).
		Order("created_at ASC").
		First(ctx)
	if err != nil {
		return domain.SprintStatus{}, err
	}

	return s, nil
}

func (r *SprintStatusRepo) CreateSprintStatus(ctx context.Context, s domain.SprintStatus) (domain.SprintStatus, error) {
	err := gorm.G[domain.SprintStatus](r.db).Create(ctx, &s)
	if err != nil {
		return domain.SprintStatus{}, err
	}

	return s, nil
}

func (r *SprintStatusRepo) UpdateSprintStatus(ctx context.Context, sprintStatusID uuid.UUID, updates map[string]any) (domain.SprintStatus, error) {
	result := r.db.
		WithContext(ctx).
		Model(&domain.SprintStatus{}).
		Where("id = ?", sprintStatusID).
		Updates(updates)

	if result.Error != nil {
		return domain.SprintStatus{}, result.Error
	}

	if result.RowsAffected == 0 {
		return domain.SprintStatus{}, gorm.ErrRecordNotFound
	}

	s, err := r.GetSprintStatusByID(ctx, sprintStatusID)
	if err != nil {
		return domain.SprintStatus{}, err
	}

	return s, nil
}

func (r *SprintStatusRepo) DeleteSprintStatus(ctx context.Context, sprintStatusID uuid.UUID) error {
	_, err := gorm.G[domain.SprintStatus](r.db).Where("id = ?", sprintStatusID).Delete(ctx)
	if err != nil {
		return err
	}

	return nil
}
