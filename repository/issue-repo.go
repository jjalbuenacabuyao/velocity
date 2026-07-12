package repo

import (
	"context"
	"fmt"
	"strconv"
	"strings"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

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

func GetIssuesByTeamID(ctx context.Context, teamID uuid.UUID) ([]models.Issue, error) {
	i, err := gorm.G[models.Issue](database.DB).
		Preload("Tags", nil).
		Preload("SubIssues", nil).
		Where("team_id = ? AND parent_issue_id IS NULL", teamID).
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
		Where("assignee_id = ? AND workspace_id = ? AND parent_issue_id IS NULL", userID, workspaceID).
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

func GetSubIssues(ctx context.Context, parentID uuid.UUID) ([]models.Issue, error) {
	s, err := gorm.G[models.Issue](database.DB).Where("parent_issue_id = ?", parentID).Find(ctx)
	if err != nil {
		return []models.Issue{}, err
	}

	return s, nil
}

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

func SearchWorkspaceIssues(ctx context.Context, workspaceID uuid.UUID, term string) ([]models.Issue, error) {
	pattern := "%" + term + "%"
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

func CreateIssue(ctx context.Context, i models.Issue) (models.Issue, error) {
	err := gorm.G[models.Issue](database.DB).Create(ctx, &i)
	if err != nil {
		return models.Issue{}, err
	}

	return i, nil
}

func UpdateIssue(ctx context.Context, issueID uuid.UUID, updates map[string]any) (models.Issue, error) {
	if len(updates) == 0 {
		return GetIssueByID(ctx, issueID)
	}

	result := database.DB.
		WithContext(ctx).
		Model(&models.Issue{}).
		Where("id = ?", issueID).
		Updates(updates)

	if result.Error != nil {
		return models.Issue{}, result.Error
	}

	if result.RowsAffected == 0 {
		return models.Issue{}, gorm.ErrRecordNotFound
	}

	i, err := GetIssueByID(ctx, issueID)
	if err != nil {
		return models.Issue{}, err
	}

	return i, nil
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

	return GetIssueByID(ctx, issueID)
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

func DeleteIssue(ctx context.Context, issue models.Issue) error {
	return database.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&issue).Association("Tags").Clear(); err != nil {
			return err
		}

		if err := tx.Model(&issue).Association("BlockedByIssues").Clear(); err != nil {
			return err
		}

		if err := tx.Model(&issue).Association("BlockingIssues").Clear(); err != nil {
			return err
		}

		result := tx.Delete(&issue)
		if result.Error != nil {
			return result.Error
		}

		if result.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}

		return nil
	})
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
