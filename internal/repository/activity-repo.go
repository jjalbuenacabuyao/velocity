package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type ActivityRepo struct {
	db *gorm.DB
}

func NewActivityRepo(db *gorm.DB) *ActivityRepo {
	return &ActivityRepo{
		db: db,
	}
}

func (r *ActivityRepo) GetActivitiesByIssueID(ctx context.Context, issueID uuid.UUID) ([]domain.Activity, error) {
	activities, err := gorm.G[domain.Activity](r.db).
		Preload("CreatedBy", nil).
		Where("issue_id = ?", issueID).
		Order("created_at desc").
		Find(ctx)
	if err != nil {
		return []domain.Activity{}, err
	}

	return activities, nil
}

func (r *ActivityRepo) CreateActivities(ctx context.Context, activities []domain.Activity) ([]domain.Activity, error) {
	if len(activities) == 0 {
		return activities, nil
	}

	err := gorm.G[domain.Activity](r.db).CreateInBatches(ctx, &activities, len(activities))
	if err != nil {
		return []domain.Activity{}, err
	}

	return activities, nil
}
