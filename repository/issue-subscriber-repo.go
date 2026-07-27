package repo

import (
	"context"
	"slices"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm/clause"
)

func IsIssueSubscribed(ctx context.Context, issueID uuid.UUID, userID uuid.UUID) (bool, error) {
	var count int64
	err := database.DB.WithContext(ctx).
		Model(&models.IssueSubscriber{}).
		Where("issue_id = ? AND user_id = ?", issueID, userID).
		Count(&count).Error
	if err != nil {
		return false, err
	}
	if count > 0 {
		return true, nil
	}

	assigneeID, err := getIssueAssigneeID(ctx, issueID)
	if err != nil {
		return false, err
	}

	return assigneeID != nil && *assigneeID == userID, nil
}

// SubscribeToIssue is idempotent: subscribing an already-subscribed user is a no-op.
func SubscribeToIssue(ctx context.Context, issueID uuid.UUID, userID uuid.UUID, createdByID uuid.UUID) error {
	sub := models.IssueSubscriber{
		IssueID: issueID,
		UserID:  userID,
	}
	sub.CreatedByID = createdByID

	return database.DB.WithContext(ctx).
		Clauses(clause.OnConflict{DoNothing: true}).
		Create(&sub).Error
}

func UnsubscribeFromIssue(ctx context.Context, issueID uuid.UUID, userID uuid.UUID) error {
	return database.DB.WithContext(ctx).
		Unscoped().
		Where("issue_id = ? AND user_id = ?", issueID, userID).
		Delete(&models.IssueSubscriber{}).Error
}

func GetIssueSubscriberIDs(ctx context.Context, issueID uuid.UUID) ([]uuid.UUID, error) {
	var ids []uuid.UUID
	err := database.DB.WithContext(ctx).
		Model(&models.IssueSubscriber{}).
		Where("issue_id = ?", issueID).
		Pluck("user_id", &ids).Error
	if err != nil {
		return []uuid.UUID{}, err
	}

	// See IsIssueSubscribed: the assignee is always an implicit subscriber.
	assigneeID, err := getIssueAssigneeID(ctx, issueID)
	if err != nil {
		return []uuid.UUID{}, err
	}

	if assigneeID != nil && !slices.Contains(ids, *assigneeID) {
		ids = append(ids, *assigneeID)
	}

	return ids, nil
}

func getIssueAssigneeID(ctx context.Context, issueID uuid.UUID) (*uuid.UUID, error) {
	var issue models.Issue
	err := database.DB.WithContext(ctx).
		Select("assignee_id").
		First(&issue, "id = ?", issueID).Error
	if err != nil {
		return nil, err
	}

	return issue.AssigneeID, nil
}
