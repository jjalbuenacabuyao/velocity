package middleware

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"gorm.io/gorm"
)

func currentUserOrAbort(c *gin.Context) (models.User, bool) {
	user, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		if errors.Is(err, repo.ErrNoCurrentUser) || errors.Is(err, gorm.ErrRecordNotFound) {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
			return models.User{}, false
		}

		c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return models.User{}, false
	}

	return user, true
}
