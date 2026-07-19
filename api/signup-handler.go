package api

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/ctxkeys"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"gorm.io/gorm"
)

// Signup provisions the DB user row for the caller. It runs behind SupabaseAuth,
// so identity (sub + email) is taken from the verified token, never the request
// body — the body only carries the display name. It is idempotent: repeated calls
// for the same identity return the existing row rather than erroring.
func Signup(c *gin.Context) {
	type CreateUserRequest struct {
		FirstName string `json:"firstName" binding:"required"`
		LastName  string `json:"lastName" binding:"required"`
		// Email is accepted for backward compatibility with the client but ignored;
		// the authoritative email comes from the verified token.
		Email string `json:"email"`
	}

	var req CreateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	sub, _ := c.Request.Context().Value(ctxkeys.SupabaseUserID).(string)
	email, _ := c.Request.Context().Value(ctxkeys.SupabaseEmail).(string)
	if sub == "" || email == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	// Already provisioned for this identity — return it unchanged.
	if existing, err := repo.GetUserBySupabaseUserID(c.Request.Context(), sub); err == nil {
		c.JSON(http.StatusOK, existing)
		return
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// A row may already exist under this email (legacy, or a concurrent request).
	if byEmail, err := repo.GetUserByEmail(c.Request.Context(), email); err == nil {
		if byEmail.SupabaseUserID != nil && *byEmail.SupabaseUserID != sub {
			c.JSON(http.StatusConflict, gin.H{"error": "Email already registered"})
			return
		}
		if byEmail.SupabaseUserID == nil {
			linked, err := repo.UpdateUser(c.Request.Context(), byEmail.ID, map[string]any{"supabase_user_id": sub})
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
				return
			}
			c.JSON(http.StatusOK, linked)
			return
		}
		c.JSON(http.StatusOK, byEmail)
		return
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	userModel := models.User{
		FirstName:      req.FirstName,
		LastName:       req.LastName,
		Email:          email,
		SupabaseUserID: &sub,
	}

	user, err := repo.CreateUser(c.Request.Context(), userModel)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, user)
}
