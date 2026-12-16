package handler

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/ctxkeys"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
	"github.com/jjalbuenacabuyao/velocity/internal/utils"
	"gorm.io/gorm"
)

const maxThumbnailLength = 2 * 1024 * 1024

type UserHandler struct {
	userRepo *repository.UserRepo
	supabase *utils.SupabaseClient
}

func NewUserHandler(userRepo *repository.UserRepo, supabase *utils.SupabaseClient) *UserHandler {
	return &UserHandler{
		userRepo: userRepo,
		supabase: supabase,
	}
}

// Register adds the signup and user routes. r must require authentication.
func (h *UserHandler) Register(r gin.IRouter) {
	r.POST("/signup", h.Signup)
	r.GET("/users/:id", h.GetUserByID)
}

// RegisterMe adds the caller's own account routes.
func (h *UserHandler) RegisterMe(r gin.IRouter) {
	r.GET("", h.GetCurrentUser)
	r.PATCH("", h.UpdateCurrentUser)
	r.DELETE("", h.DeleteCurrentUser)
}

func (h *UserHandler) GetCurrentUser(c *gin.Context) {
	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	c.JSON(http.StatusOK, currentUser)
}

func (h *UserHandler) GetUserByID(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid id"})
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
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

func (h *UserHandler) UpdateCurrentUser(c *gin.Context) {
	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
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
		thumbnail, err := helpers.ParseOptionalStringJSON(raw)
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

	updatedUser, err := h.userRepo.UpdateUser(c.Request.Context(), currentUser.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updatedUser)
}

// DeleteCurrentUser permanently deletes the caller's own account. It is
// self-scoped like the rest of /me — identity comes from the verified token, so
// there is no id to accept and a user can only ever delete themselves.
func (h *UserHandler) DeleteCurrentUser(c *gin.Context) {
	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	if err := h.userRepo.HardDeleteUser(c.Request.Context(), currentUser.ID); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)

	// The app data is gone; now remove what lives on the Supabase side.
	if currentUser.SupabaseUserID != nil {
		supabaseUserID := *currentUser.SupabaseUserID
		utils.Go(c.Request.Context(), "user.delete.supabase-cleanup", func(ctx context.Context) {
			// Storage before auth: object paths are keyed by the auth uid, so if
			// this fails we want that id still resolvable for a manual cleanup.
			if err := h.supabase.PurgeSupabaseUserFiles(ctx, supabaseUserID); err != nil {
				slog.Error("failed to purge Supabase storage files", "supabaseUserID", supabaseUserID, "err", err)
			}

			if err := h.supabase.DeleteSupabaseAuthUser(ctx, supabaseUserID); err != nil {
				slog.Error("failed to delete Supabase auth user", "supabaseUserID", supabaseUserID, "err", err)
			}
		})
	}
}

// Signup provisions the DB user row for the caller. It runs behind SupabaseAuth,
// so identity (sub + email) is taken from the verified token, never the request
// body — the body only carries the display name. It is idempotent: repeated calls
// for the same identity return the existing row rather than erroring.
func (h *UserHandler) Signup(c *gin.Context) {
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
	if existing, err := h.userRepo.GetUserBySupabaseUserID(c.Request.Context(), sub); err == nil {
		c.JSON(http.StatusOK, existing)
		return
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// A row may already exist under this email (legacy, or a concurrent request).
	if byEmail, err := h.userRepo.GetUserByEmail(c.Request.Context(), email); err == nil {
		if byEmail.SupabaseUserID != nil && *byEmail.SupabaseUserID != sub {
			c.JSON(http.StatusConflict, gin.H{"error": "Email already registered"})
			return
		}
		if byEmail.SupabaseUserID == nil {
			linked, err := h.userRepo.UpdateUser(c.Request.Context(), byEmail.ID, map[string]any{"supabase_user_id": sub})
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

	userModel := domain.User{
		FirstName:      req.FirstName,
		LastName:       req.LastName,
		Email:          email,
		SupabaseUserID: &sub,
	}

	user, err := h.userRepo.CreateUser(c.Request.Context(), userModel)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, user)
}
