package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type donePercentageAggregate struct {
	Count int64
	Total int64
}

func recalculateAncestorDonePercentages(
	ctx context.Context,
	tx *gorm.DB,
	parentID *uuid.UUID,
	includeFirst bool,
) ([]domain.Issue, error) {
	var updatedAncestors []domain.Issue
	first := true

	for parentID != nil {
		var parent domain.Issue
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ?", *parentID).
			First(&parent).Error; err != nil {
			return nil, err
		}

		var aggregate donePercentageAggregate
		if err := tx.Model(&domain.Issue{}).
			Select("COUNT(*) AS count, COALESCE(SUM(done_percentage), 0) AS total").
			Where("parent_issue_id = ?", parent.ID).
			Scan(&aggregate).Error; err != nil {
			return nil, err
		}

		// Once the final sub-issue is removed, the former parent becomes a leaf
		// and retains its last calculated value for subsequent manual editing.
		if aggregate.Count == 0 {
			if first && includeFirst {
				refreshed, err := getIssueForRealtime(ctx, tx, parent.ID)
				if err != nil {
					return nil, err
				}
				updatedAncestors = append(updatedAncestors, refreshed)
			}
			break
		}

		donePercentage := roundedDonePercentage(aggregate.Total, aggregate.Count)
		changed := parent.DonePercentage != donePercentage
		if changed {
			if err := tx.Model(&domain.Issue{}).
				Where("id = ?", parent.ID).
				Update("done_percentage", donePercentage).Error; err != nil {
				return nil, err
			}
		}

		if changed || (first && includeFirst) {
			refreshed, err := getIssueForRealtime(ctx, tx, parent.ID)
			if err != nil {
				return nil, err
			}
			updatedAncestors = append(updatedAncestors, refreshed)
		}

		if !changed {
			break
		}

		parentID = parent.ParentIssueID
		first = false
	}

	return updatedAncestors, nil
}

func roundedDonePercentage(total, count int64) int {
	return int((total + count/2) / count)
}

func getIssueForRealtime(ctx context.Context, tx *gorm.DB, issueID uuid.UUID) (domain.Issue, error) {
	issue, err := gorm.G[domain.Issue](tx).
		Preload("Tags", nil).
		Preload("SubIssues", nil).
		Preload("BlockedByIssues", nil).
		Preload("BlockingIssues", nil).
		Where("id = ?", issueID).
		First(ctx)
	if err != nil {
		return domain.Issue{}, err
	}

	setIssueTagIDs(&issue)
	setIssueSubIssueIDs(&issue)
	setIssueBlockedByIDs(&issue)
	setIssueBlockingIDs(&issue)

	return issue, nil
}

func setIssueTagIDs(i *domain.Issue) {
	i.TagIDs = make([]uuid.UUID, 0, len(i.Tags))
	for _, tag := range i.Tags {
		i.TagIDs = append(i.TagIDs, tag.ID)
	}
}

func setIssueSubIssueIDs(i *domain.Issue) {
	i.SubIssueIDs = make([]uuid.UUID, 0, len(i.SubIssues))
	for _, subIssue := range i.SubIssues {
		i.SubIssueIDs = append(i.SubIssueIDs, subIssue.ID)
	}
}

func setIssueBlockedByIDs(i *domain.Issue) {
	i.BlockedByIssueIDs = make([]uuid.UUID, 0, len(i.BlockedByIssues))
	for _, blocker := range i.BlockedByIssues {
		i.BlockedByIssueIDs = append(i.BlockedByIssueIDs, blocker.ID)
	}
}

func setIssueBlockingIDs(i *domain.Issue) {
	i.BlockingIssueIDs = make([]uuid.UUID, 0, len(i.BlockingIssues))
	for _, blocking := range i.BlockingIssues {
		i.BlockingIssueIDs = append(i.BlockingIssueIDs, blocking.ID)
	}
}
