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

		if _, err := repo.GetTeamInWorkspace(c.Request.Context(), teamID, workspaceID); err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				c.AbortWithStatusJSON(http.StatusNotFound, gin.H{"error": "Team not found"})
				return
			}

			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}

		teamRole, err := repo.GetTeamMemberRole(c.Request.Context(), teamID, currentUser.ID)
		if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}

		if teamRole == models.TeamRoleLead {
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
