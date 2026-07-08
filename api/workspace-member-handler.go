package api

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
	"gorm.io/gorm"
)

func GetWorkspaceMembers(c *gin.Context) {
	wID, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	members, err := repo.GetWorkspaceMembersWithRoles(c.Request.Context(), wID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, members)
}

func AddWorkspaceMember(c *gin.Context) {
	wID, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	var req struct {
		Email string `json:"email" binding:"required,email"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	user, err := repo.GetUserByEmail(c.Request.Context(), req.Email)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "No user found with that email"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	isMember, err := repo.IsMember(c.Request.Context(), wID, user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if isMember {
		c.JSON(http.StatusConflict, gin.H{"error": "User is already a member"})
		return
	}

	if err := repo.AddMember(c.Request.Context(), wID, user.ID, models.WorkspaceRoleMember); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	member, err := repo.GetMemberWithRole(c.Request.Context(), wID, user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, member)
}

func UpdateWorkspaceMemberRole(c *gin.Context) {
	wID, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	uID, err := uuid.Parse(c.Param("userId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user id"})
		return
	}

	var req struct {
		Role models.WorkspaceRole `json:"role" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}
	if !req.Role.IsValid() {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid role"})
		return
	}

	isMember, err := repo.IsMember(c.Request.Context(), wID, uID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if !isMember {
		c.JSON(http.StatusNotFound, gin.H{"error": "Member not found"})
		return
	}

	currentRole, err := repo.GetMemberRole(c.Request.Context(), wID, uID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Prevent demoting the last remaining admin.
	if currentRole == models.WorkspaceRoleAdmin && req.Role != models.WorkspaceRoleAdmin {
		adminCount, err := repo.CountAdmins(c.Request.Context(), wID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
		if adminCount <= 1 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Workspace must have at least one admin"})
			return
		}
	}

	if err := repo.SetMemberRole(c.Request.Context(), wID, uID, req.Role); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	member, err := repo.GetMemberWithRole(c.Request.Context(), wID, uID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, member)
}

func RemoveWorkspaceMember(c *gin.Context) {
	wID, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	uID, err := uuid.Parse(c.Param("userId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user id"})
		return
	}

	isMember, err := repo.IsMember(c.Request.Context(), wID, uID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if !isMember {
		c.JSON(http.StatusNotFound, gin.H{"error": "Member not found"})
		return
	}

	currentRole, err := repo.GetMemberRole(c.Request.Context(), wID, uID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Prevent removing the last remaining admin.
	if currentRole == models.WorkspaceRoleAdmin {
		adminCount, err := repo.CountAdmins(c.Request.Context(), wID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
		if adminCount <= 1 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Workspace must have at least one admin"})
			return
		}
	}

	if err := repo.RemoveMember(c.Request.Context(), wID, uID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}
