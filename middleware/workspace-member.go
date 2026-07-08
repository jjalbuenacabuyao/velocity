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

func WorkspaceMember() gin.HandlerFunc {
	return func(c *gin.Context) {
		workspaceID, err := uuid.Parse(c.Param("workspaceID"))
		if err != nil {
			c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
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

		var membershipCount int64
		err = database.DB.WithContext(c.Request.Context()).
			Table("workspace_user").
			Where("workspace_id = ? AND user_id = ?", workspaceID, currentUser.ID).
			Count(&membershipCount).Error
		if err != nil {
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}

		if membershipCount == 0 {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
			return
		}

		c.Next()
	}
}

// WorkspaceAdmin ensures the current user is an admin of the workspace. It runs
// after WorkspaceMember (which already confirmed membership), so it only checks
// the role on the workspace_user join row.
func WorkspaceAdmin() gin.HandlerFunc {
	return func(c *gin.Context) {
		workspaceID, err := uuid.Parse(c.Param("workspaceID"))
		if err != nil {
			c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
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

		if role != models.WorkspaceRoleAdmin {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
			return
		}

		c.Next()
	}
}
