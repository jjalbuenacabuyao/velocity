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

func GetIssuesByTeamID(ctx context.Context, teamID uuid.UUID) ([]models.Issue, error) {
  i, err := gorm.G[models.Issue](database.DB).Where("team_id = ?", teamID).Find(ctx)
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

	maxSequence := 0
	for _, issueKey := range issueKeys {
		if !strings.HasPrefix(issueKey, teamCode) {
			continue
		}

		sequence, err := strconv.Atoi(strings.TrimPrefix(issueKey, teamCode))
		if err != nil {
			continue
		}

		if sequence > maxSequence {
			maxSequence = sequence
		}
	}

	return fmt.Sprintf("%s%d", teamCode, maxSequence+1), nil
}

func CreateIssue(ctx context.Context, i models.Issue) (models.Issue, error) {
  err := gorm.G[models.Issue](database.DB).Create(ctx, &i)
  if err != nil {
    return models.Issue{}, err
  }

  return i, nil
}
