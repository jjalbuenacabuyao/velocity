package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/utils"
)

// WorkspaceAdmin ensures the current user is an admin of the workspace.
func (a *Access) WorkspaceAdmin() gin.HandlerFunc {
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

		role, err := a.workspaceMemberRepo.GetMemberRole(c.Request.Context(), workspaceID, currentUser.ID)
		if err != nil {
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}

		if role != domain.WorkspaceRoleAdmin {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
			return
		}

		c.Next()
	}
}
