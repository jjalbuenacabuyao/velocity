package repo

import (
	"context"

	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func CreateIssue(ctx context.Context, i models.Issue) (models.Issue, error) {
  err := gorm.G[models.Issue](database.DB).Create(ctx, &i)
  if err != nil {
    return models.Issue{}, err
  }

  return i, nil
}