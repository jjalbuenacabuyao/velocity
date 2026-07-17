package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
)

// WorkspaceAdmin ensures the current user is an admin of the workspace. It runs
// after WorkspaceMember (which already confirmed the workspace exists and that
// the caller belongs to it), so it only checks the role on the join row.
func WorkspaceAdmin() gin.HandlerFunc {
	return func(c *gin.Context) {
		workspaceID, err := utils.GetParamByKey(c, "workspaceID")
		if err != nil {
			c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
			return
		}

		currentUser, ok := currentUserOrAbort(c)
		if !ok {
			return
		}

		role, err := repo.GetMemberRole(c.Request.Context(), workspaceID, currentUser.ID)
		if err != nil {
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}

		if role != models.WorkspaceRoleAdmin {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
			return
		}

		c.Next()
	}
}
