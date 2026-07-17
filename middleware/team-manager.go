package middleware

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
	"gorm.io/gorm"
)

// TeamManager allows the request only if the current user is the team's leader
// or an admin of the workspace. It runs after WorkspaceMember (group-level),
// which already confirmed workspace membership.
func TeamManager() gin.HandlerFunc {
	return func(c *gin.Context) {
		workspaceID, err := utils.GetParamByKey(c, "workspaceID")
		if err != nil {
			c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
			return
		}

		teamID, err := utils.GetParamByKey(c, "teamId")
		if err != nil {
			c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "Invalid team id"})
			return
		}

		currentUser, ok := currentUserOrAbort(c)
		if !ok {
			return
		}

		team, err := repo.GetTeamInWorkspace(c.Request.Context(), teamID, workspaceID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				c.AbortWithStatusJSON(http.StatusNotFound, gin.H{"error": "Team not found"})
				return
			}

			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}

		if team.LeaderID != nil && *team.LeaderID == currentUser.ID {
			c.Next()
			return
		}

		role, err := repo.GetMemberRole(c.Request.Context(), workspaceID, currentUser.ID)
		if err != nil {
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}

		if role == models.WorkspaceRoleAdmin {
			c.Next()
			return
		}

		c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
	}
}
