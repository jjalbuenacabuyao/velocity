package handler

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
	"gorm.io/gorm"
)

type WorkspaceMemberHandler struct {
	userRepo            *repository.UserRepo
	workspaceMemberRepo *repository.WorkspaceMemberRepo
}

func NewWorkspaceMemberHandler(userRepo *repository.UserRepo, workspaceMemberRepo *repository.WorkspaceMemberRepo) *WorkspaceMemberHandler {
	return &WorkspaceMemberHandler{
		userRepo:            userRepo,
		workspaceMemberRepo: workspaceMemberRepo,
	}
}

// Register adds the membership routes to the workspace group. admin gates the writes.
func (h *WorkspaceMemberHandler) Register(r gin.IRouter, admin gin.HandlerFunc) {
	g := r.Group("/members")
	g.GET("", h.GetWorkspaceMembers)
	g.POST("", admin, h.AddWorkspaceMember)
	g.PATCH("/:userId", admin, h.UpdateWorkspaceMemberRole)
	g.DELETE("/:userId", admin, h.RemoveWorkspaceMember)
}

func (h *WorkspaceMemberHandler) GetWorkspaceMembers(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	members, err := h.workspaceMemberRepo.GetWorkspaceMembersWithRoles(c.Request.Context(), w.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, members)
}

func (h *WorkspaceMemberHandler) AddWorkspaceMember(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	var req struct {
		Email string `json:"email" binding:"required,email"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	user, err := h.userRepo.GetUserByEmail(c.Request.Context(), req.Email)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "No user found with that email"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	isMember, err := h.workspaceMemberRepo.IsUserWorkspaceMember(c.Request.Context(), w.ID, user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if isMember {
		c.JSON(http.StatusConflict, gin.H{"error": "User is already a member"})
		return
	}

	if err := h.workspaceMemberRepo.AddMember(c.Request.Context(), w.ID, user.ID, domain.WorkspaceRoleMember); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	member, err := h.workspaceMemberRepo.GetMemberWithRole(c.Request.Context(), w.ID, user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, member)
}

func (h *WorkspaceMemberHandler) UpdateWorkspaceMemberRole(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	uID, err := uuid.Parse(c.Param("userId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user id"})
		return
	}

	var req struct {
		Role domain.WorkspaceRole `json:"role" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}
	if !req.Role.IsValid() {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid role"})
		return
	}

	isMember, err := h.workspaceMemberRepo.IsUserWorkspaceMember(c.Request.Context(), w.ID, uID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if !isMember {
		c.JSON(http.StatusNotFound, gin.H{"error": "Member not found"})
		return
	}

	currentRole, err := h.workspaceMemberRepo.GetMemberRole(c.Request.Context(), w.ID, uID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Prevent demoting the last remaining admin.
	if currentRole == domain.WorkspaceRoleAdmin && req.Role != domain.WorkspaceRoleAdmin {
		adminCount, err := h.workspaceMemberRepo.CountAdmins(c.Request.Context(), w.ID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
		if adminCount <= 1 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Workspace must have at least one admin"})
			return
		}
	}

	if err := h.workspaceMemberRepo.SetMemberRole(c.Request.Context(), w.ID, uID, req.Role); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	member, err := h.workspaceMemberRepo.GetMemberWithRole(c.Request.Context(), w.ID, uID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, member)
}

func (h *WorkspaceMemberHandler) RemoveWorkspaceMember(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	uID, err := uuid.Parse(c.Param("userId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user id"})
		return
	}

	isMember, err := h.workspaceMemberRepo.IsUserWorkspaceMember(c.Request.Context(), w.ID, uID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if !isMember {
		c.JSON(http.StatusNotFound, gin.H{"error": "Member not found"})
		return
	}

	currentRole, err := h.workspaceMemberRepo.GetMemberRole(c.Request.Context(), w.ID, uID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Prevent removing the last remaining admin.
	if currentRole == domain.WorkspaceRoleAdmin {
		adminCount, err := h.workspaceMemberRepo.CountAdmins(c.Request.Context(), w.ID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
		if adminCount <= 1 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Workspace must have at least one admin"})
			return
		}
	}

	if err := h.workspaceMemberRepo.RemoveMember(c.Request.Context(), w.ID, uID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}
