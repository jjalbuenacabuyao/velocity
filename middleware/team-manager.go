package middleware

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

// TeamManager allows the request only if the current user is the team's leader
// or an admin of the workspace. It runs after WorkspaceMember (group-level),
// which already confirmed workspace membership.
func TeamManager() gin.HandlerFunc {
	return func(c *gin.Context) {
		workspaceID, err := uuid.Parse(c.Param("workspaceID"))
		if err != nil {
			c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
			return
		}

		teamID, err := uuid.Parse(c.Param("teamId"))
		if err != nil {
			c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "Invalid team id"})
			return
		}

		email, ok := c.Request.Context().Value(SupabaseEmailContextKey).(string)
		if !ok || email == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
			return
		}

		var currentUser models.User
		err = database.DB.WithContext(c.Request.Context()).
			Where("email = ?", email).
			First(&currentUser).Error
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
				return
			}

			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}

		var leaderID *uuid.UUID
		err = database.DB.WithContext(c.Request.Context()).
			Table("teams").
			Select("leader_id").
			Where("id = ?", teamID).
			Scan(&leaderID).Error
		if err != nil {
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}

		if leaderID != nil && *leaderID == currentUser.ID {
			c.Next()
			return
		}

		var role models.WorkspaceRole
		err = database.DB.WithContext(c.Request.Context()).
			Table("workspace_user").
			Select("role").
			Where("workspace_id = ? AND user_id = ?", workspaceID, currentUser.ID).
			Scan(&role).Error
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
