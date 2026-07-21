package api

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
	"gorm.io/gorm"
)

const maxThumbnailLength = 2 * 1024 * 1024

func GetCurrentUser(c *gin.Context) {
	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	c.JSON(http.StatusOK, currentUser)
}

func GetUserByID(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid id"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	if id != currentUser.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	c.JSON(http.StatusOK, currentUser)
}

func UpdateCurrentUser(c *gin.Context) {
	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	var body map[string]json.RawMessage
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	updates := map[string]any{}

	if raw, ok := body["thumbnail"]; ok {
		thumbnail, err := parseOptionalStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		if thumbnail != nil && len(*thumbnail) > maxThumbnailLength {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Thumbnail is too large"})
			return
		}

		updates["thumbnail"] = thumbnail
	}

	updatedUser, err := repo.UpdateUser(c.Request.Context(), currentUser.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updatedUser)
}

// DeleteCurrentUser permanently deletes the caller's own account. It is
// self-scoped like the rest of /me — identity comes from the verified token, so
// there is no id to accept and a user can only ever delete themselves.
func DeleteCurrentUser(c *gin.Context) {
	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	if err := repo.HardDeleteUser(c.Request.Context(), currentUser.ID); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// The app data is gone; now remove the Supabase auth identity. Do this after
	// the DB delete so a failure here only orphans the auth user (logged) rather
	// than stranding a user whose auth is gone but whose data — and login — remain.
	if currentUser.SupabaseUserID != nil {
		if err := utils.DeleteSupabaseAuthUser(c.Request.Context(), *currentUser.SupabaseUserID); err != nil {
			slog.Error("failed to delete Supabase auth user", "supabaseUserID", *currentUser.SupabaseUserID, "err", err)
		}
	}

	c.Status(http.StatusNoContent)
}

func parseOptionalStringJSON(raw json.RawMessage) (*string, error) {
	if isJSONNull(raw) {
		return nil, nil
	}

	value, err := parseRequiredStringJSON(raw)
	if err != nil {
		return nil, err
	}

	return &value, nil
}
