package helpers

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateTeamExist(c context.Context, id string) (models.Team, error) {
	uuid, err := uuid.Parse(id)
	if err != nil {
		return models.Team{}, err
	}

	t, err := repo.GetTeamByID(c, uuid)
	if err != nil {
		return models.Team{}, err
	}

	return t, nil
}

func ValidateTeamInWorkspace(c context.Context, id string, wID uuid.UUID) (models.Team, error) {
	t, err := ValidateTeamExist(c, id)
	if err != nil {
		return models.Team{}, err
	}

	if t.WorkspaceID != wID {
		return models.Team{}, ErrNotInWorkspace
	}

	return t, nil
}

var ErrNotATeamMember = errors.New("caller is not a member of this team")

func ValidateTeamMembership(c context.Context, teamID uuid.UUID, userID uuid.UUID, wID uuid.UUID) error {
	isMember, err := repo.IsTeamMember(c, teamID, userID)
	if err != nil {
		return err
	}

	if isMember {
		return nil
	}

	role, err := repo.GetMemberRole(c, wID, userID)
	if err != nil {
		return err
	}

	if role == models.WorkspaceRoleAdmin {
		return nil
	}

	return ErrNotATeamMember
}

func ValidateTeamsInWorkspace(c context.Context, ids []string, wID uuid.UUID) ([]models.Team, error) {
	teams, err := ValidateTeamsExist(c, ids)
	if err != nil {
		return []models.Team{}, err
	}

	for _, t := range teams {
		if t.WorkspaceID != wID {
			return []models.Team{}, ErrNotInWorkspace
		}
	}

	return teams, nil
}

func ValidateTeamsExist(c context.Context, ids []string) ([]models.Team, error) {
	uuids := make([]uuid.UUID, 0, len(ids))
	for _, id := range ids {
		i, err := uuid.Parse(id)
		if err != nil {
			return []models.Team{}, err
		}
		uuids = append(uuids, i)
	}

	t, err := repo.GetTeamsByIDs(c, uuids)
	if err != nil {
		return []models.Team{}, err
	}

	if len(uuids) != len(t) {
		return []models.Team{}, errors.New("One or more team does not exist")
	}

	teamSet := make(map[uuid.UUID]struct{}, len(t))
	for _, t := range t {
		teamSet[t.ID] = struct{}{}
	}

	for _, id := range uuids {
		if _, ok := teamSet[id]; !ok {
			return []models.Team{}, errors.New("Team does not exist")
		}
	}

	return t, nil
}
