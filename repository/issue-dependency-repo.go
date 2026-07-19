package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
)

func GetBlockedByIssues(ctx context.Context, issueID uuid.UUID) ([]models.Issue, error) {
	i, err := GetIssueByIDWithPreload(ctx, issueID, IssueDetailBlockedBy)
	if err != nil {
		return []models.Issue{}, err
	}

	return i.BlockedByIssues, nil
}

func GetBlockingIssues(ctx context.Context, issueID uuid.UUID) ([]models.Issue, error) {
	i, err := GetIssueByIDWithPreload(ctx, issueID, IssueDetailBlocking)
	if err != nil {
		return []models.Issue{}, err
	}

	return i.BlockingIssues, nil
}

func UpdateIssueBlockedBy(ctx context.Context, issueID uuid.UUID, blockers []models.Issue) (models.Issue, error) {
	issue, err := GetIssueByID(ctx, issueID)
	if err != nil {
		return models.Issue{}, err
	}

	if err := database.DB.WithContext(ctx).Model(&issue).Association("BlockedByIssues").Replace(blockers); err != nil {
		return models.Issue{}, err
	}

	return GetIssueByID(ctx, issueID)
}

func UpdateIssueBlocking(ctx context.Context, issueID uuid.UUID, blocking []models.Issue) (models.Issue, error) {
	issue, err := GetIssueByID(ctx, issueID)
	if err != nil {
		return models.Issue{}, err
	}

	if err := database.DB.WithContext(ctx).Model(&issue).Association("BlockingIssues").Replace(blocking); err != nil {
		return models.Issue{}, err
	}

	return GetIssueByID(ctx, issueID)
}
