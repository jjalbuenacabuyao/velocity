package validators

import (
	"context"

	"github.com/go-playground/validator/v10"
	"github.com/google/uuid"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

var ValidWorkspaceMembers validator.Func = func(fl validator.FieldLevel) bool {
	memberIDs, ok := fl.Field().Interface().([]string)
	if !ok {
		return false
	}

	if len(memberIDs) == 0 {
		return true
	}

	workspaceIDField := fl.Parent().FieldByName("WorkspaceID")
	if !workspaceIDField.IsValid() {
		return false
	}

	workspaceID, err := uuid.Parse(workspaceIDField.String())
	if err != nil {
		return false
	}

	workspaceMembers, err := repo.GetMembersByWorkspaceID(context.Background(), workspaceID)
	if err != nil {
		return false
	}

	memberSet := make(map[uuid.UUID]struct{}, len(workspaceMembers))
	for _, member := range workspaceMembers {
		memberSet[member.ID] = struct{}{}
	}

	for _, memberID := range memberIDs {
		id, err := uuid.Parse(memberID)
		if err != nil {
			return false
		}

		if _, ok := memberSet[id]; !ok {
			return false
		}
	}

	return true
}
