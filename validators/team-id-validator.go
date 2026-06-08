package validators

import (
	"context"

	"github.com/go-playground/validator/v10"
	"github.com/google/uuid"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

var ValidTeamIDs validator.Func = func(fl validator.FieldLevel) bool {
  teamIDs, ok := fl.Field().Interface().([]string)
  if !ok {
    return false
  }

  if len(teamIDs) == 0 {
		return true
	}

  uuids := make([]uuid.UUID, 0, len(teamIDs))
  for _, id := range teamIDs {
    i, err := uuid.Parse(id)
    if err != nil {
      return false
    }
    uuids = append(uuids, i)
  }

  c := context.Background()
  t, err := repo.GetTeamsByIDs(c, uuids)
  if err != nil {
    return false
  }

  teamSet := make(map[uuid.UUID]struct{}, len(t))
  for _, t := range t {
    teamSet[t.ID] = struct{}{}
  }

  for _, id := range uuids {
    if _, ok := teamSet[id]; !ok {
      return false
    }
  }

  return true
}