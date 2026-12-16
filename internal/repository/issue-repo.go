package repository

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var ErrIssueHasSubIssues = errors.New("issue has sub-issues")

type IssueDetail string

const (
	IssueDetailTags        IssueDetail = "Tags"
	IssueDetailParentIssue IssueDetail = "ParentIssue"
	IssueDetailSubIssues   IssueDetail = "SubIssues"
	IssueDetailBlockedBy   IssueDetail = "BlockedByIssues"
	IssueDetailBlocking    IssueDetail = "BlockingIssues"
)

type IssueRepo struct {
	db *gorm.DB
}

func NewIssueRepo(db *gorm.DB) *IssueRepo {
	return &IssueRepo{
		db: db,
	}
}

func (r *IssueRepo) GetIssueByID(ctx context.Context, id uuid.UUID) (domain.Issue, error) {
	i, err := gorm.G[domain.Issue](r.db).Where("id = ?", id).First(ctx)
	if err != nil {
		return domain.Issue{}, err
	}

	return i, err
}

func (r *IssueRepo) GetIssueByIDWithPreload(ctx context.Context, id uuid.UUID, details ...IssueDetail) (domain.Issue, error) {
	preloadedDetails := map[IssueDetail]bool{}
	query := gorm.G[domain.Issue](r.db).Where("id = ?", id)

	for _, detail := range details {
		switch detail {
		case IssueDetailTags, IssueDetailParentIssue, IssueDetailSubIssues, IssueDetailBlockedBy, IssueDetailBlocking:
			if preloadedDetails[detail] {
				continue
			}
			query = query.Preload(string(detail), nil)
			preloadedDetails[detail] = true
		}
	}

	i, err := query.First(ctx)
	if err != nil {
		return domain.Issue{}, err
	}

	if preloadedDetails[IssueDetailTags] {
		setIssueTagIDs(&i)
	}
	if preloadedDetails[IssueDetailSubIssues] {
		setIssueSubIssueIDs(&i)
	}
	if preloadedDetails[IssueDetailBlockedBy] {
		setIssueBlockedByIDs(&i)
	}
	if preloadedDetails[IssueDetailBlocking] {
		setIssueBlockingIDs(&i)
	}

	return i, nil
}

func (r *IssueRepo) GetIssuesByIDs(ctx context.Context, ids uuid.UUIDs) ([]domain.Issue, error) {
	i, err := gorm.G[domain.Issue](r.db).Where("id IN ?", ids).Find(ctx)
	if err != nil {
		return []domain.Issue{}, err
	}

	return i, nil
}

func (r *IssueRepo) GetIssuesByTeamID(ctx context.Context, teamID uuid.UUID, visibility string, visibilityArgs []any) ([]domain.Issue, error) {
	q := gorm.G[domain.Issue](r.db).
		Preload("Tags", nil).
		Preload("SubIssues", nil).
		Preload("BlockedByIssues", nil).
		Preload("BlockingIssues", nil).
		Where("team_id = ? AND parent_issue_id IS NULL", teamID)
	if visibility != "" {
		q = q.Where(visibility, visibilityArgs...)
	}

	i, err := q.Find(ctx)
	if err != nil {
		return []domain.Issue{}, err
	}

	for index := range i {
		setIssueTagIDs(&i[index])
		setIssueSubIssueIDs(&i[index])
		setIssueBlockedByIDs(&i[index])
		setIssueBlockingIDs(&i[index])
	}
	return i, nil
}

func (r *IssueRepo) GetIssuesByProjectID(ctx context.Context, projectID uuid.UUID, visibility string, visibilityArgs []any) ([]domain.Issue, error) {
	q := gorm.G[domain.Issue](r.db).
		Preload("Tags", nil).
		Preload("SubIssues", nil).
		Where("project_id = ? AND parent_issue_id IS NULL", projectID)
	if visibility != "" {
		q = q.Where(visibility, visibilityArgs...)
	}

	i, err := q.Find(ctx)
	if err != nil {
		return []domain.Issue{}, err
	}

	for index := range i {
		setIssueTagIDs(&i[index])
		setIssueSubIssueIDs(&i[index])
	}
	return i, nil
}

func (r *IssueRepo) GetSubIssues(ctx context.Context, parentID uuid.UUID) ([]domain.Issue, error) {
	s, err := gorm.G[domain.Issue](r.db).Where("parent_issue_id = ?", parentID).Find(ctx)
	if err != nil {
		return []domain.Issue{}, err
	}

	return s, nil
}

// escapeLike neutralizes LIKE/ILIKE wildcards in user-supplied search input so a
// term like "%" or "_" matches literally instead of scanning the whole column.
func escapeLike(term string) string {
	replacer := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	return replacer.Replace(term)
}

func (r *IssueRepo) SearchWorkspaceIssues(ctx context.Context, workspaceID uuid.UUID, term string) ([]domain.Issue, error) {
	pattern := "%" + escapeLike(term) + "%"
	i, err := gorm.G[domain.Issue](r.db).
		Where("workspace_id = ? AND (issue_key ILIKE ? OR title ILIKE ?)", workspaceID, pattern, pattern).
		Limit(20).
		Find(ctx)
	if err != nil {
		return []domain.Issue{}, err
	}

	return i, nil
}

func (r *IssueRepo) GetIssuesByWorkspaceIDAndIDs(ctx context.Context, workspaceID uuid.UUID, ids []uuid.UUID) ([]domain.Issue, error) {
	if len(ids) == 0 {
		return []domain.Issue{}, nil
	}

	i, err := gorm.G[domain.Issue](r.db).
		Where("workspace_id = ? AND id IN ?", workspaceID, ids).
		Find(ctx)
	if err != nil {
		return []domain.Issue{}, err
	}

	return i, nil
}

// nextIssueKeyTx claims the next "<teamCode>-<n>" key from the workspace's
// counter. It must run inside the transaction that inserts the issue: the
// counter row stays locked until that transaction ends, which serializes
// concurrent creates for the same code, and a rolled-back create gives its
// number back.
func nextIssueKeyTx(tx *gorm.DB, workspaceID uuid.UUID, teamCode string) (string, error) {
	var next int
	err := tx.Raw(
		`UPDATE issue_key_counters SET last_value = last_value + 1
		WHERE workspace_id = ? AND team_code = ?
		RETURNING last_value`,
		workspaceID, teamCode,
	).Scan(&next).Error
	if err != nil {
		return "", err
	}

	if next == 0 {
		// No counter yet for this code: seed it from the keys already issued so
		// numbering carries on from where it was. When two first-time creates
		// race, the loser's insert waits on the winner's row and then takes the
		// conflict branch, so it still gets the following number.
		seed, err := maxIssueKeySequenceTx(tx, workspaceID, teamCode)
		if err != nil {
			return "", err
		}

		err = tx.Raw(
			`INSERT INTO issue_key_counters (workspace_id, team_code, last_value)
			VALUES (?, ?, ?)
			ON CONFLICT (workspace_id, team_code) DO UPDATE
			SET last_value = GREATEST(issue_key_counters.last_value + 1, EXCLUDED.last_value)
			RETURNING last_value`,
			workspaceID, teamCode, seed+1,
		).Scan(&next).Error
		if err != nil {
			return "", err
		}
	}

	return fmt.Sprintf("%s-%d", teamCode, next), nil
}

// maxIssueKeySequenceTx returns the highest n among the workspace's existing
// "<teamCode>-<n>" keys, soft-deleted issues included since their keys still
// occupy the unique index. Only used once per code, to seed its counter.
func maxIssueKeySequenceTx(tx *gorm.DB, workspaceID uuid.UUID, teamCode string) (int, error) {
	// Keys are formatted as "<teamCode>-<n>", so strip the full "<teamCode>-"
	// prefix before parsing — trimming only teamCode leaves "-n", which Atoi
	// reads as a negative number and never advances maxSequence.
	prefix := teamCode + "-"

	var issueKeys []string
	err := tx.
		Unscoped().
		Model(&domain.Issue{}).
		Where("workspace_id = ? AND issue_key LIKE ?", workspaceID, escapeLike(prefix)+"%").
		Pluck("issue_key", &issueKeys).Error
	if err != nil {
		return 0, err
	}

	maxSequence := 0
	for _, issueKey := range issueKeys {
		sequence, err := strconv.Atoi(strings.TrimPrefix(issueKey, prefix))
		if err != nil {
			continue
		}

		if sequence > maxSequence {
			maxSequence = sequence
		}
	}

	return maxSequence, nil
}

// HardDeleteIssuesTx permanently removes the issues matching cond inside an
// existing transaction. It exists for account deletion: unlike DeleteIssue, this
// is a real row removal (Unscoped), so every reference whose foreign key does not
// cascade must be cleared first or the delete fails: the issue_tag and
// issue_blocker join rows, the files on the issues' comments, and the parent link
// of any sub-issue (a sub-issue that is not itself being removed is kept, without
// a parent). The comments, activities, subscribers, notifications and issue
// attachments then go by ON DELETE CASCADE.
func HardDeleteIssuesTx(tx *gorm.DB, cond string, args ...any) error {
	var issueIDs []uuid.UUID
	if err := tx.Unscoped().
		Model(&domain.Issue{}).
		Where(cond, args...).
		Pluck("id", &issueIDs).Error; err != nil {
		return err
	}
	if len(issueIDs) == 0 {
		return nil
	}

	if err := tx.Exec("DELETE FROM issue_tag WHERE issue_id IN ?", issueIDs).Error; err != nil {
		return err
	}
	if err := tx.Exec(
		"DELETE FROM issue_blocker WHERE issue_id IN ? OR blocked_by_issue_id IN ?",
		issueIDs, issueIDs,
	).Error; err != nil {
		return err
	}
	if err := tx.Exec(
		"DELETE FROM comment_attachments WHERE comment_id IN (SELECT id FROM comments WHERE issue_id IN ?)",
		issueIDs,
	).Error; err != nil {
		return err
	}
	if err := tx.Exec("UPDATE issues SET parent_issue_id = NULL WHERE parent_issue_id IN ?", issueIDs).Error; err != nil {
		return err
	}

	return tx.Unscoped().Where("id IN ?", issueIDs).Delete(&domain.Issue{}).Error
}

// CreateIssue assigns i its issue key from teamCode and inserts it.
func (r *IssueRepo) CreateIssue(ctx context.Context, i domain.Issue, teamCode string) (domain.Issue, []domain.Issue, error) {
	var updatedAncestors []domain.Issue
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		issueKey, err := nextIssueKeyTx(tx, i.WorkspaceID, teamCode)
		if err != nil {
			return err
		}
		i.IssueKey = issueKey

		if err := gorm.G[domain.Issue](tx).Create(ctx, &i); err != nil {
			return err
		}

		updatedAncestors, err = recalculateAncestorDonePercentages(ctx, tx, i.ParentIssueID, true)
		return err
	})
	if err != nil {
		return domain.Issue{}, nil, err
	}

	return i, updatedAncestors, nil
}

func (r *IssueRepo) UpdateIssue(ctx context.Context, issueID uuid.UUID, updates map[string]any) (domain.Issue, []domain.Issue, error) {
	var updatedIssue domain.Issue
	var updatedAncestors []domain.Issue

	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var issue domain.Issue
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ?", issueID).
			First(&issue).Error; err != nil {
			return err
		}

		_, updatesDonePercentage := updates["done_percentage"]
		if updatesDonePercentage {
			var childCount int64
			if err := tx.Model(&domain.Issue{}).
				Where("parent_issue_id = ?", issueID).
				Count(&childCount).Error; err != nil {
				return err
			}
			if childCount > 0 {
				return ErrIssueHasSubIssues
			}
		}

		if len(updates) > 0 {
			result := tx.Model(&domain.Issue{}).Where("id = ?", issueID).Updates(updates)
			if result.Error != nil {
				return result.Error
			}
			if result.RowsAffected == 0 {
				return gorm.ErrRecordNotFound
			}
		}

		if updatesDonePercentage {
			var recalculateErr error
			updatedAncestors, recalculateErr = recalculateAncestorDonePercentages(ctx, tx, issue.ParentIssueID, false)
			if recalculateErr != nil {
				return recalculateErr
			}
		}

		var findErr error
		updatedIssue, findErr = getIssueForRealtime(ctx, tx, issueID)
		if findErr != nil {
			return findErr
		}

		return nil
	})
	if err != nil {
		return domain.Issue{}, nil, err
	}

	return updatedIssue, updatedAncestors, nil
}

func (r *IssueRepo) UpdateIssueTags(ctx context.Context, issueID uuid.UUID, tags []domain.Tag) (domain.Issue, error) {
	issue, err := r.GetIssueByID(ctx, issueID)
	if err != nil {
		return domain.Issue{}, err
	}

	err = r.db.WithContext(ctx).Model(&issue).Association("Tags").Replace(tags)
	if err != nil {
		return domain.Issue{}, err
	}

	return r.GetIssueByIDWithPreload(
		ctx,
		issueID,
		IssueDetailTags,
		IssueDetailSubIssues,
		IssueDetailBlockedBy,
		IssueDetailBlocking,
	)
}

// DeleteIssue soft-deletes the issue and returns the ancestors whose done
// percentage moved as a result, plus the Storage object paths of the
// attachments it carried. Issues are soft-deleted, so the attachments' FK
// cascade never fires — the rows are cleared here instead, and the caller
// purges the objects once the transaction has committed.
func (r *IssueRepo) DeleteIssue(ctx context.Context, issue domain.Issue) ([]domain.Issue, []string, error) {
	var updatedAncestors []domain.Issue
	attachmentPaths := []string{}

	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var lockedIssue domain.Issue
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ?", issue.ID).
			First(&lockedIssue).Error; err != nil {
			return err
		}

		if err := tx.Model(&lockedIssue).Association("Tags").Clear(); err != nil {
			return err
		}

		if err := tx.Model(&lockedIssue).Association("BlockedByIssues").Clear(); err != nil {
			return err
		}

		if err := tx.Model(&lockedIssue).Association("BlockingIssues").Clear(); err != nil {
			return err
		}

		if err := tx.Model(&domain.IssueAttachment{}).
			Where("issue_id = ?", lockedIssue.ID).
			Pluck("path", &attachmentPaths).Error; err != nil {
			return err
		}

		if err := tx.Where("issue_id = ?", lockedIssue.ID).
			Delete(&domain.IssueAttachment{}).Error; err != nil {
			return err
		}

		result := tx.Delete(&lockedIssue)
		if result.Error != nil {
			return result.Error
		}

		if result.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}

		var recalculateErr error
		updatedAncestors, recalculateErr = recalculateAncestorDonePercentages(ctx, tx, lockedIssue.ParentIssueID, true)
		return recalculateErr
	})
	if err != nil {
		return nil, nil, err
	}

	return updatedAncestors, attachmentPaths, nil
}
