package repo

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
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

func GetIssueByID(ctx context.Context, id uuid.UUID) (models.Issue, error) {
	i, err := gorm.G[models.Issue](database.DB).Where("id = ?", id).First(ctx)
	if err != nil {
		return models.Issue{}, err
	}

	return i, err
}

func GetIssueByIDWithPreload(ctx context.Context, id uuid.UUID, details ...IssueDetail) (models.Issue, error) {
	preloadedDetails := map[IssueDetail]bool{}
	query := gorm.G[models.Issue](database.DB).Where("id = ?", id)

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
		return models.Issue{}, err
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

func GetIssuesByIDs(ctx context.Context, ids uuid.UUIDs) ([]models.Issue, error) {
	i, err := gorm.G[models.Issue](database.DB).Where("id IN ?", ids).Find(ctx)
	if err != nil {
		return []models.Issue{}, err
	}

	return i, nil
}

func GetIssuesByTeamID(ctx context.Context, teamID uuid.UUID, visibility string, visibilityArgs []any) ([]models.Issue, error) {
	q := gorm.G[models.Issue](database.DB).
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
		return []models.Issue{}, err
	}

	for index := range i {
		setIssueTagIDs(&i[index])
		setIssueSubIssueIDs(&i[index])
		setIssueBlockedByIDs(&i[index])
		setIssueBlockingIDs(&i[index])
	}
	return i, nil
}

func GetIssuesByProjectID(ctx context.Context, projectID uuid.UUID, visibility string, visibilityArgs []any) ([]models.Issue, error) {
	q := gorm.G[models.Issue](database.DB).
		Preload("Tags", nil).
		Preload("SubIssues", nil).
		Where("project_id = ? AND parent_issue_id IS NULL", projectID)
	if visibility != "" {
		q = q.Where(visibility, visibilityArgs...)
	}

	i, err := q.Find(ctx)
	if err != nil {
		return []models.Issue{}, err
	}

	for index := range i {
		setIssueTagIDs(&i[index])
		setIssueSubIssueIDs(&i[index])
	}
	return i, nil
}

func GetSubIssues(ctx context.Context, parentID uuid.UUID) ([]models.Issue, error) {
	s, err := gorm.G[models.Issue](database.DB).Where("parent_issue_id = ?", parentID).Find(ctx)
	if err != nil {
		return []models.Issue{}, err
	}

	return s, nil
}

// escapeLike neutralizes LIKE/ILIKE wildcards in user-supplied search input so a
// term like "%" or "_" matches literally instead of scanning the whole column.
func escapeLike(term string) string {
	replacer := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	return replacer.Replace(term)
}

func SearchWorkspaceIssues(ctx context.Context, workspaceID uuid.UUID, term string) ([]models.Issue, error) {
	pattern := "%" + escapeLike(term) + "%"
	i, err := gorm.G[models.Issue](database.DB).
		Where("workspace_id = ? AND (issue_key ILIKE ? OR title ILIKE ?)", workspaceID, pattern, pattern).
		Limit(20).
		Find(ctx)
	if err != nil {
		return []models.Issue{}, err
	}

	return i, nil
}

func GetIssuesByWorkspaceIDAndIDs(ctx context.Context, workspaceID uuid.UUID, ids []uuid.UUID) ([]models.Issue, error) {
	if len(ids) == 0 {
		return []models.Issue{}, nil
	}

	i, err := gorm.G[models.Issue](database.DB).
		Where("workspace_id = ? AND id IN ?", workspaceID, ids).
		Find(ctx)
	if err != nil {
		return []models.Issue{}, err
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
		Model(&models.Issue{}).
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

// HardDeleteIssuesTx permanently removes the issues matching cond (plus their
// many2many join rows) inside an existing transaction. It exists for account
// deletion: unlike DeleteIssue, this is a real row removal (Unscoped), so the
// issue_tag/issue_blocker join rows — whose foreign keys default to ON DELETE
// RESTRICT — must be cleared first or the issue delete fails. Rows that cascade
// on the issue (comments, activities, subscribers, notifications) are handled by
// their ON DELETE CASCADE constraints.
func HardDeleteIssuesTx(tx *gorm.DB, cond string, args ...any) error {
	var issueIDs []uuid.UUID
	if err := tx.Unscoped().
		Model(&models.Issue{}).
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

	return tx.Unscoped().Where("id IN ?", issueIDs).Delete(&models.Issue{}).Error
}

// CreateIssue assigns i its issue key from teamCode and inserts it.
func CreateIssue(ctx context.Context, i models.Issue, teamCode string) (models.Issue, []models.Issue, error) {
	var updatedAncestors []models.Issue
	err := database.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		issueKey, err := nextIssueKeyTx(tx, i.WorkspaceID, teamCode)
		if err != nil {
			return err
		}
		i.IssueKey = issueKey

		if err := gorm.G[models.Issue](tx).Create(ctx, &i); err != nil {
			return err
		}

		updatedAncestors, err = recalculateAncestorDonePercentages(ctx, tx, i.ParentIssueID, true)
		return err
	})
	if err != nil {
		return models.Issue{}, nil, err
	}

	return i, updatedAncestors, nil
}

func UpdateIssue(ctx context.Context, issueID uuid.UUID, updates map[string]any) (models.Issue, []models.Issue, error) {
	var updatedIssue models.Issue
	var updatedAncestors []models.Issue

	err := database.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var issue models.Issue
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ?", issueID).
			First(&issue).Error; err != nil {
			return err
		}

		_, updatesDonePercentage := updates["done_percentage"]
		if updatesDonePercentage {
			var childCount int64
			if err := tx.Model(&models.Issue{}).
				Where("parent_issue_id = ?", issueID).
				Count(&childCount).Error; err != nil {
				return err
			}
			if childCount > 0 {
				return ErrIssueHasSubIssues
			}
		}

		if len(updates) > 0 {
			result := tx.Model(&models.Issue{}).Where("id = ?", issueID).Updates(updates)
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
		return models.Issue{}, nil, err
	}

	return updatedIssue, updatedAncestors, nil
}

func UpdateIssueTags(ctx context.Context, issueID uuid.UUID, tags []models.Tag) (models.Issue, error) {
	issue, err := GetIssueByID(ctx, issueID)
	if err != nil {
		return models.Issue{}, err
	}

	err = database.DB.WithContext(ctx).Model(&issue).Association("Tags").Replace(tags)
	if err != nil {
		return models.Issue{}, err
	}

	return GetIssueByIDWithPreload(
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
func DeleteIssue(ctx context.Context, issue models.Issue) ([]models.Issue, []string, error) {
	var updatedAncestors []models.Issue
	attachmentPaths := []string{}

	err := database.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var lockedIssue models.Issue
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

		if err := tx.Model(&models.IssueAttachment{}).
			Where("issue_id = ?", lockedIssue.ID).
			Pluck("path", &attachmentPaths).Error; err != nil {
			return err
		}

		if err := tx.Where("issue_id = ?", lockedIssue.ID).
			Delete(&models.IssueAttachment{}).Error; err != nil {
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

