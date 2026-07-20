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

func GetIssuesByTeamID(ctx context.Context, teamID uuid.UUID) ([]models.Issue, error) {
	i, err := gorm.G[models.Issue](database.DB).
		Preload("Tags", nil).
		Preload("SubIssues", nil).
		Preload("BlockedByIssues", nil).
		Preload("BlockingIssues", nil).
		Where("team_id = ? AND parent_issue_id IS NULL", teamID).
		Find(ctx)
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

func GetIssuesByProjectID(ctx context.Context, projectID uuid.UUID) ([]models.Issue, error) {
	i, err := gorm.G[models.Issue](database.DB).
		Preload("Tags", nil).
		Preload("SubIssues", nil).
		Where("project_id = ? AND parent_issue_id IS NULL", projectID).
		Find(ctx)
	if err != nil {
		return []models.Issue{}, err
	}

	for index := range i {
		setIssueTagIDs(&i[index])
		setIssueSubIssueIDs(&i[index])
	}
	return i, nil
}

func GetIssuesByAssigneeAndWorkspaceID(ctx context.Context, workspaceID uuid.UUID, userID uuid.UUID) ([]models.Issue, error) {
	i, err := gorm.G[models.Issue](database.DB).
		Preload("Tags", nil).
		Preload("SubIssues", nil).
		Preload("BlockedByIssues", nil).
		Preload("BlockingIssues", nil).
		Where("assignee_id = ? AND workspace_id = ? AND parent_issue_id IS NULL", userID, workspaceID).
		Find(ctx)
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

func GenerateNextIssueKey(ctx context.Context, workspaceID uuid.UUID, teamCode string) (string, error) {
	var issueKeys []string
	err := database.DB.
		Unscoped().
		Model(&models.Issue{}).
		Where("workspace_id = ?", workspaceID).
		Pluck("issue_key", &issueKeys).Error
	if err != nil {
		return "", err
	}

	// Keys are formatted as "<teamCode>-<n>", so strip the full "<teamCode>-"
	// prefix before parsing — trimming only teamCode leaves "-n", which Atoi
	// reads as a negative number and never advances maxSequence.
	prefix := teamCode + "-"
	maxSequence := 0
	for _, issueKey := range issueKeys {
		if !strings.HasPrefix(issueKey, prefix) {
			continue
		}

		sequence, err := strconv.Atoi(strings.TrimPrefix(issueKey, prefix))
		if err != nil {
			continue
		}

		if sequence > maxSequence {
			maxSequence = sequence
		}
	}

	return fmt.Sprintf("%s-%d", teamCode, maxSequence+1), nil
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

func CreateIssue(ctx context.Context, i models.Issue) (models.Issue, []models.Issue, error) {
	var updatedAncestors []models.Issue
	err := database.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := gorm.G[models.Issue](tx).Create(ctx, &i); err != nil {
			return err
		}

		var err error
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

func DeleteIssue(ctx context.Context, issue models.Issue) ([]models.Issue, error) {
	var updatedAncestors []models.Issue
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

	return updatedAncestors, err
}

type donePercentageAggregate struct {
	Count int64
	Total int64
}

func recalculateAncestorDonePercentages(
	ctx context.Context,
	tx *gorm.DB,
	parentID *uuid.UUID,
	includeFirst bool,
) ([]models.Issue, error) {
	var updatedAncestors []models.Issue
	first := true

	for parentID != nil {
		var parent models.Issue
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ?", *parentID).
			First(&parent).Error; err != nil {
			return nil, err
		}

		var aggregate donePercentageAggregate
		if err := tx.Model(&models.Issue{}).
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
			if err := tx.Model(&models.Issue{}).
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

func getIssueForRealtime(ctx context.Context, tx *gorm.DB, issueID uuid.UUID) (models.Issue, error) {
	issue, err := gorm.G[models.Issue](tx).
		Preload("Tags", nil).
		Preload("SubIssues", nil).
		Preload("BlockedByIssues", nil).
		Preload("BlockingIssues", nil).
		Where("id = ?", issueID).
		First(ctx)
	if err != nil {
		return models.Issue{}, err
	}

	setIssueTagIDs(&issue)
	setIssueSubIssueIDs(&issue)
	setIssueBlockedByIDs(&issue)
	setIssueBlockingIDs(&issue)

	return issue, nil
}

func setIssueTagIDs(i *models.Issue) {
	i.TagIDs = make([]uuid.UUID, 0, len(i.Tags))
	for _, tag := range i.Tags {
		i.TagIDs = append(i.TagIDs, tag.ID)
	}
}

func setIssueSubIssueIDs(i *models.Issue) {
	i.SubIssueIDs = make([]uuid.UUID, 0, len(i.SubIssues))
	for _, subIssue := range i.SubIssues {
		i.SubIssueIDs = append(i.SubIssueIDs, subIssue.ID)
	}
}

func setIssueBlockedByIDs(i *models.Issue) {
	i.BlockedByIssueIDs = make([]uuid.UUID, 0, len(i.BlockedByIssues))
	for _, blocker := range i.BlockedByIssues {
		i.BlockedByIssueIDs = append(i.BlockedByIssueIDs, blocker.ID)
	}
}

func setIssueBlockingIDs(i *models.Issue) {
	i.BlockingIssueIDs = make([]uuid.UUID, 0, len(i.BlockingIssues))
	for _, blocking := range i.BlockingIssues {
		i.BlockingIssueIDs = append(i.BlockingIssueIDs, blocking.ID)
	}
}
