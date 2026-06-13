package helpers

import (
	"context"
	"errors"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
)

func ValidateWorkspaceExistence(c *gin.Context) (models.Workspace, error) {
	wID, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		return models.Workspace{}, err
	}

	w, err := repo.GetWorkspaceById(c.Request.Context(), wID)
	if err != nil {
		return models.Workspace{}, err
	}

	return w, nil
}

func ValidateWorkspaceMembership(c context.Context, wID uuid.UUID, userID string) (models.User, error) {
	user, err := ValidateUserExistence(c, userID)
	if err != nil {
		return models.User{}, err
	}

	member, err := repo.GetMemberByWorkspaceID(c, wID, user.ID)
	if err != nil || member.ID != user.ID {
		return models.User{}, err
	}

	return member, nil
}

func ValidateWorkspaceMemberships(c context.Context, wID uuid.UUID, userIDs []string) ([]models.User, error) {
	uuids := make([]uuid.UUID, 0, len(userIDs))
	for _, id := range userIDs {
		i, err := uuid.Parse(id)
		if err != nil {
			return []models.User{}, err
		}
		uuids = append(uuids, i)
	}

	members, err := repo.GetMembersByWorkspaceID(c, wID, uuids)
	if err != nil {
		return []models.User{}, err
	}

	if len(members) != len(uuids) {
		return []models.User{}, errors.New("One or more user does not exist")
	}

	return members, nil
}
