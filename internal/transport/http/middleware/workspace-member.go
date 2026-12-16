package middleware

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/internal/ctxkeys"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
	"github.com/jjalbuenacabuyao/velocity/internal/utils"
	"gorm.io/gorm"
)

func (a *Access) WorkspaceMember() gin.HandlerFunc {
	return func(c *gin.Context) {
		workspaceID, err := utils.GetParamByKey(c, "workspaceID")
		if err != nil {
			c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
			return
		}

		currentUser, ok := a.currentUserOrAbort(c)
		if !ok {
			return
		}

		workspace, role, err := a.workspaceMemberRepo.GetWorkspaceForMember(c.Request.Context(), workspaceID, currentUser.ID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				c.AbortWithStatusJSON(http.StatusNotFound, gin.H{"error": "Workspace not found"})
				return
			}

			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}

		c.Set(ctxkeys.Workspace, workspace)
		// The same row proved the caller's role; seed it so the admin, team and
		// issue-permission checks downstream don't query it again.
		c.Request = c.Request.WithContext(repository.WithMemberRole(c.Request.Context(), workspace.ID, currentUser.ID, role))

		c.Next()
	}
}
