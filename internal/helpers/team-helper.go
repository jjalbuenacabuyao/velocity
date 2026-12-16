package helpers

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

func (val *Validator) ValidateTeamExist(c context.Context, id string) (domain.Team, error) {
	uuid, err := uuid.Parse(id)
	if err != nil {
		return domain.Team{}, err
	}

	t, err := val.teamRepo.GetTeamByID(c, uuid)
	if err != nil {
		return domain.Team{}, err
	}

	return t, nil
}

func (val *Validator) ValidateTeamInWorkspace(c context.Context, id string, wID uuid.UUID) (domain.Team, error) {
	t, err := val.ValidateTeamExist(c, id)
	if err != nil {
		return domain.Team{}, err
	}

	if t.WorkspaceID != wID {
		return domain.Team{}, ErrNotInWorkspace
	}

	return t, nil
}

var ErrNotATeamMember = errors.New("caller is not a member of this team")

func (perm *Permissions) ValidateTeamMembership(c context.Context, teamID uuid.UUID, userID uuid.UUID, wID uuid.UUID) error {
	isMember, err := perm.teamMemberRepo.IsTeamMember(c, teamID, userID)
	if err != nil {
		return err
	}

	if isMember {
		return nil
	}

	role, err := perm.workspaceMemberRepo.GetMemberRole(c, wID, userID)
	if err != nil {
		return err
	}

	if role == domain.WorkspaceRoleAdmin {
		return nil
	}

	return ErrNotATeamMember
}

func (val *Validator) ValidateTeamsInWorkspace(c context.Context, ids []string, wID uuid.UUID) ([]domain.Team, error) {
	teams, err := val.ValidateTeamsExist(c, ids)
	if err != nil {
		return []domain.Team{}, err
	}

	for _, t := range teams {
		if t.WorkspaceID != wID {
			return []domain.Team{}, ErrNotInWorkspace
		}
	}

	return teams, nil
}

func (val *Validator) ValidateTeamsExist(c context.Context, ids []string) ([]domain.Team, error) {
	uuids := make([]uuid.UUID, 0, len(ids))
	for _, id := range ids {
		i, err := uuid.Parse(id)
		if err != nil {
			return []domain.Team{}, err
		}
		uuids = append(uuids, i)
	}

	t, err := val.teamRepo.GetTeamsByIDs(c, uuids)
	if err != nil {
		return []domain.Team{}, err
	}

	if len(uuids) != len(t) {
		return []domain.Team{}, errors.New("One or more team does not exist")
	}

	teamSet := make(map[uuid.UUID]struct{}, len(t))
	for _, t := range t {
		teamSet[t.ID] = struct{}{}
	}

	for _, id := range uuids {
		if _, ok := teamSet[id]; !ok {
			return []domain.Team{}, errors.New("Team does not exist")
		}
	}

	return t, nil
}
