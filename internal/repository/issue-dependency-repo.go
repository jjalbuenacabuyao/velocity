package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

func (r *IssueRepo) GetBlockedByIssues(ctx context.Context, issueID uuid.UUID) ([]domain.Issue, error) {
	i, err := r.GetIssueByIDWithPreload(ctx, issueID, IssueDetailBlockedBy)
	if err != nil {
		return []domain.Issue{}, err
	}

	return i.BlockedByIssues, nil
}

func (r *IssueRepo) GetBlockingIssues(ctx context.Context, issueID uuid.UUID) ([]domain.Issue, error) {
	i, err := r.GetIssueByIDWithPreload(ctx, issueID, IssueDetailBlocking)
	if err != nil {
		return []domain.Issue{}, err
	}

	return i.BlockingIssues, nil
}

func (r *IssueRepo) UpdateIssueBlockedBy(ctx context.Context, issueID uuid.UUID, blockers []domain.Issue) (domain.Issue, error) {
	issue, err := r.GetIssueByID(ctx, issueID)
	if err != nil {
		return domain.Issue{}, err
	}

	if err := r.db.WithContext(ctx).Model(&issue).Association("BlockedByIssues").Replace(blockers); err != nil {
		return domain.Issue{}, err
	}

	return r.GetIssueByID(ctx, issueID)
}

func (r *IssueRepo) UpdateIssueBlocking(ctx context.Context, issueID uuid.UUID, blocking []domain.Issue) (domain.Issue, error) {
	issue, err := r.GetIssueByID(ctx, issueID)
	if err != nil {
		return domain.Issue{}, err
	}

	if err := r.db.WithContext(ctx).Model(&issue).Association("BlockingIssues").Replace(blocking); err != nil {
		return domain.Issue{}, err
	}

	return r.GetIssueByID(ctx, issueID)
}
