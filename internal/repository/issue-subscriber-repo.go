package repository

import (
	"context"
	"slices"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type IssueSubscriberRepo struct {
	db *gorm.DB
}

func NewIssueSubscriberRepo(db *gorm.DB) *IssueSubscriberRepo {
	return &IssueSubscriberRepo{
		db: db,
	}
}

func (r *IssueSubscriberRepo) IsIssueSubscribed(ctx context.Context, issueID uuid.UUID, userID uuid.UUID) (bool, error) {
	var count int64
	err := r.db.WithContext(ctx).
		Model(&domain.IssueSubscriber{}).
		Where("issue_id = ? AND user_id = ?", issueID, userID).
		Count(&count).Error
	if err != nil {
		return false, err
	}
	if count > 0 {
		return true, nil
	}

	assigneeID, err := r.getIssueAssigneeID(ctx, issueID)
	if err != nil {
		return false, err
	}

	return assigneeID != nil && *assigneeID == userID, nil
}

// SubscribeToIssue is idempotent: subscribing an already-subscribed user is a no-op.
func (r *IssueSubscriberRepo) SubscribeToIssue(ctx context.Context, issueID uuid.UUID, userID uuid.UUID, createdByID uuid.UUID) error {
	sub := domain.IssueSubscriber{
		IssueID: issueID,
		UserID:  userID,
	}
	sub.CreatedByID = createdByID

	return r.db.WithContext(ctx).
		Clauses(clause.OnConflict{DoNothing: true}).
		Create(&sub).Error
}

func (r *IssueSubscriberRepo) UnsubscribeFromIssue(ctx context.Context, issueID uuid.UUID, userID uuid.UUID) error {
	return r.db.WithContext(ctx).
		Unscoped().
		Where("issue_id = ? AND user_id = ?", issueID, userID).
		Delete(&domain.IssueSubscriber{}).Error
}

func (r *IssueSubscriberRepo) GetIssueSubscriberIDs(ctx context.Context, issueID uuid.UUID) ([]uuid.UUID, error) {
	var ids []uuid.UUID
	err := r.db.WithContext(ctx).
		Model(&domain.IssueSubscriber{}).
		Where("issue_id = ?", issueID).
		Pluck("user_id", &ids).Error
	if err != nil {
		return []uuid.UUID{}, err
	}

	// See IsIssueSubscribed: the assignee is always an implicit subscriber.
	assigneeID, err := r.getIssueAssigneeID(ctx, issueID)
	if err != nil {
		return []uuid.UUID{}, err
	}

	if assigneeID != nil && !slices.Contains(ids, *assigneeID) {
		ids = append(ids, *assigneeID)
	}

	return ids, nil
}

func (r *IssueSubscriberRepo) getIssueAssigneeID(ctx context.Context, issueID uuid.UUID) (*uuid.UUID, error) {
	var issue domain.Issue
	err := r.db.WithContext(ctx).
		Select("assignee_id").
		First(&issue, "id = ?", issueID).Error
	if err != nil {
		return nil, err
	}

	return issue.AssigneeID, nil
}
