package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateIssueExistence(c context.Context, id string) (models.Issue, error) {
	issueID, err := uuid.Parse(id)
	if err != nil {
		return models.Issue{}, err
	}

	i, err := repo.GetIssueByID(c, issueID)
	if err != nil {
		return models.Issue{}, err
	}

	return i, nil
}
