package middleware

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
	"gorm.io/gorm"
)

func (a *Access) currentUserOrAbort(c *gin.Context) (domain.User, bool) {
	user, err := a.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		if errors.Is(err, repository.ErrNoCurrentUser) || errors.Is(err, gorm.ErrRecordNotFound) {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
			return domain.User{}, false
		}

		c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return domain.User{}, false
	}

	return user, true
}
