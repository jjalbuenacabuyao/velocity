package helpers

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateIssueExist(c context.Context, id string) (models.Issue, error) {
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

// ValidateIssueInWorkspace resolves an issue and confirms it belongs to wID,
// returning ErrNotInWorkspace if it does not.
func ValidateIssueInWorkspace(c context.Context, id string, wID uuid.UUID) (models.Issue, error) {
	i, err := ValidateIssueExist(c, id)
	if err != nil {
		return models.Issue{}, err
	}

	if i.WorkspaceID != wID {
		return models.Issue{}, ErrNotInWorkspace
	}

	return i, nil
}

func ValidateIssuesExist(c context.Context, ids []string) ([]models.Issue, error) {
	uuids := make(uuid.UUIDs, 0, len(ids))

	for _, i := range ids {
		parsed, err := uuid.Parse(i)
		if err != nil {
			return []models.Issue{}, err
		}
		uuids = append(uuids, parsed)
	}

	i, err := repo.GetIssuesByIDs(c, uuids)
	if err != nil {
		return []models.Issue{}, err
	}

	if len(i) != len(ids) {
		return []models.Issue{}, errors.New("one or more issue does not exist")
	}

	return i, nil
}
