package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetActivitiesByIssueID(ctx context.Context, issueID uuid.UUID) ([]models.Activity, error) {
	activities, err := gorm.G[models.Activity](database.DB).
		Preload("CreatedBy", nil).
		Where("issue_id = ?", issueID).
		Order("created_at desc").
		Find(ctx)
	if err != nil {
		return []models.Activity{}, err
	}

	return activities, nil
}

func CreateActivities(ctx context.Context, activities []models.Activity) ([]models.Activity, error) {
	if len(activities) == 0 {
		return activities, nil
	}

	err := gorm.G[models.Activity](database.DB).CreateInBatches(ctx, &activities, len(activities))
	if err != nil {
		return []models.Activity{}, err
	}

	return activities, nil
}
