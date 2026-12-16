package helpers

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

func (val *Validator) ValidateIssueExist(c context.Context, id string) (domain.Issue, error) {
	issueID, err := uuid.Parse(id)
	if err != nil {
		return domain.Issue{}, err
	}

	i, err := val.issueRepo.GetIssueByID(c, issueID)
	if err != nil {
		return domain.Issue{}, err
	}

	return i, nil
}

func (val *Validator) ValidateIssueInWorkspace(c context.Context, id string, wID uuid.UUID) (domain.Issue, error) {
	i, err := val.ValidateIssueExist(c, id)
	if err != nil {
		return domain.Issue{}, err
	}

	if i.WorkspaceID != wID {
		return domain.Issue{}, ErrNotInWorkspace
	}

	return i, nil
}

func (val *Validator) ValidateIssuesExist(c context.Context, ids []string) ([]domain.Issue, error) {
	uuids := make(uuid.UUIDs, 0, len(ids))

	for _, i := range ids {
		parsed, err := uuid.Parse(i)
		if err != nil {
			return []domain.Issue{}, err
		}
		uuids = append(uuids, parsed)
	}

	i, err := val.issueRepo.GetIssuesByIDs(c, uuids)
	if err != nil {
		return []domain.Issue{}, err
	}

	if len(i) != len(ids) {
		return []domain.Issue{}, errors.New("one or more issue does not exist")
	}

	return i, nil
}
