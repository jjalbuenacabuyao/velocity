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

	// The assignee is always considered subscribed, even if no explicit
	// issue_subscribers row exists yet (e.g. issues assigned before this
	// feature existed) — this keeps "assignee is subscribed" an invariant
	// rather than something that can silently drift out of sync.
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

// UnsubscribeFromIssue hard-deletes the row (Unscoped) rather than relying on
// Base's soft delete: idx_issue_subscriber is a plain unique index on
// (issue_id, user_id) with no `WHERE deleted_at IS NULL` clause, so a
// soft-deleted row would permanently occupy that unique slot and make
// SubscribeToIssue's OnConflict{DoNothing: true} silently no-op forever on
// any future re-subscribe attempt for the same issue/user pair.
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
