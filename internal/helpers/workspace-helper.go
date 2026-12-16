package helpers

import (
	"context"
	"errors"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/ctxkeys"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

var ErrNotInWorkspace = errors.New("entity does not belong to this workspace")

var ErrNoWorkspaceInContext = errors.New("no workspace in request context")

func WorkspaceFromContext(c *gin.Context) (domain.Workspace, error) {
	value, ok := c.Get(ctxkeys.Workspace)
	if !ok {
		return domain.Workspace{}, ErrNoWorkspaceInContext
	}

	w, ok := value.(domain.Workspace)
	if !ok {
		return domain.Workspace{}, ErrNoWorkspaceInContext
	}

	return w, nil
}

var ErrNotAWorkspaceMember = errors.New("caller is not a member of this workspace")

func (perm *Permissions) RequireWorkspaceMembership(c context.Context, wID uuid.UUID, userID uuid.UUID) error {
	_, _, err := perm.workspaceMemberRepo.GetWorkspaceForMember(c, wID, userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return ErrNotAWorkspaceMember
		}

		return err
	}

	return nil
}

func (val *Validator) ValidateWorkspaceMembership(c context.Context, wID uuid.UUID, userID string) (domain.User, error) {
	user, err := val.ValidateUserExist(c, userID)
	if err != nil {
		return domain.User{}, err
	}

	member, err := val.userRepo.GetMemberByWorkspaceID(c, wID, user.ID)
	if err != nil || member.ID != user.ID {
		return domain.User{}, err
	}

	return member, nil
}

func (val *Validator) ValidateWorkspaceMemberships(c context.Context, wID uuid.UUID, userIDs []string) ([]domain.User, error) {
	uuids := make([]uuid.UUID, 0, len(userIDs))
	for _, id := range userIDs {
		i, err := uuid.Parse(id)
		if err != nil {
			return []domain.User{}, err
		}
		uuids = append(uuids, i)
	}

	members, err := val.userRepo.GetMembersByWorkspaceID(c, wID, uuids)
	if err != nil {
		return []domain.User{}, err
	}

	if len(members) != len(uuids) {
		return []domain.User{}, errors.New("One or more user does not exist")
	}

	return members, nil
}
