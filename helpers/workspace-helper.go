package helpers

import (
	"context"
	"errors"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/ctxkeys"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"gorm.io/gorm"
)

var ErrNotInWorkspace = errors.New("entity does not belong to this workspace")

var ErrNoWorkspaceInContext = errors.New("no workspace in request context")

func WorkspaceFromContext(c *gin.Context) (models.Workspace, error) {
	value, ok := c.Get(ctxkeys.Workspace)
	if !ok {
		return models.Workspace{}, ErrNoWorkspaceInContext
	}

	w, ok := value.(models.Workspace)
	if !ok {
		return models.Workspace{}, ErrNoWorkspaceInContext
	}

	return w, nil
}

var ErrNotAWorkspaceMember = errors.New("caller is not a member of this workspace")

func RequireWorkspaceMembership(c context.Context, wID uuid.UUID, userID uuid.UUID) error {
	_, _, err := repo.GetWorkspaceForMember(c, wID, userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return ErrNotAWorkspaceMember
		}

		return err
	}

	return nil
}

func ValidateWorkspaceMembership(c context.Context, wID uuid.UUID, userID string) (models.User, error) {
	user, err := ValidateUserExist(c, userID)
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
