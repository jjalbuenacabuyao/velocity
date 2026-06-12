package repo

import (
	"context"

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

func CreateIssue(ctx context.Context, i models.Issue) (models.Issue, error) {
  err := gorm.G[models.Issue](database.DB).Create(ctx, &i)
  if err != nil {
    return models.Issue{}, err
  }

  return i, nil
}