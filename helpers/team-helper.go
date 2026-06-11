package helpers

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func ValidateTeamExistence (c context.Context, id string) (models.Team, error) {
  uuid, err := uuid.Parse(id)
  if err != nil {
    return models.Team{}, err
  }

  t, err := repo.GetTeamByID(c, uuid)
  if err != nil {
    return models.Team{}, nil
  }

  return t, nil
}

func ValidateTeamsExixtence(c context.Context, ids []string) ([]models.Team, error) {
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