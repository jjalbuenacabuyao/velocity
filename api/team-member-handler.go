package api

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"gorm.io/gorm"
)

// validateTeamMemberRoute resolves the route's team and confirms it belongs to
// the route's workspace, so a team can only ever be managed through the URL of
// the workspace that owns it.
func validateTeamMemberRoute(c *gin.Context) (models.Team, uuid.UUID, bool) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return models.Team{}, uuid.Nil, false
	}

	t, err := helpers.ValidateTeamInWorkspace(c.Request.Context(), c.Param("teamId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return models.Team{}, uuid.Nil, false
	}

	return t, w.ID, true
}

func GetTeamMembers(c *gin.Context) {
	team, _, ok := validateTeamMemberRoute(c)
	if !ok {
		return
	}

	members, err := repo.GetTeamMembers(c.Request.Context(), team.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, members)
}

func AddTeamMember(c *gin.Context) {
	team, wID, ok := validateTeamMemberRoute(c)
	if !ok {
		return
	}
	teamID := team.ID

	var req struct {
		UserID string          `json:"userId" binding:"required"`
		Role   models.TeamRole `json:"role" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}
	if !req.Role.IsValid() {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid role"})
		return
	}

	// The user must already belong to the workspace.
	user, err := helpers.ValidateWorkspaceMembership(c.Request.Context(), wID, req.UserID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "User is not a workspace member"})
		return
	}

	isMember, err := repo.IsTeamMember(c.Request.Context(), teamID, user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if isMember {
		c.JSON(http.StatusConflict, gin.H{"error": "User is already a team member"})
		return
	}

	if err := repo.AddTeamMember(c.Request.Context(), teamID, user.ID, req.Role); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	member, err := repo.GetTeamMemberWithRole(c.Request.Context(), teamID, user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, member)
}

func RemoveTeamMember(c *gin.Context) {
	team, _, ok := validateTeamMemberRoute(c)
	if !ok {
		return
	}
	teamID := team.ID

	userID, err := uuid.Parse(c.Param("userId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user id"})
		return
	}

	role, err := repo.GetTeamMemberRole(c.Request.Context(), teamID, userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Member not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Never let a team lose its last lead.
	if role == models.TeamRoleLead {
		leads, err := repo.CountTeamLeads(c.Request.Context(), teamID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
		if leads <= 1 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Assign another lead before removing the last one"})
			return
		}
	}

	if err := repo.RemoveTeamMember(c.Request.Context(), teamID, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}

func SetTeamMemberRole(c *gin.Context) {
	team, _, ok := validateTeamMemberRoute(c)
	if !ok {
		return
	}
	teamID := team.ID

	userID, err := uuid.Parse(c.Param("userId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user id"})
		return
	}

	var req struct {
		Role models.TeamRole `json:"role" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}
	if !req.Role.IsValid() {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid role"})
		return
	}

	current, err := repo.GetTeamMemberRole(c.Request.Context(), teamID, userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "The user must be a team member"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Demoting the current member away from lead must not orphan the team.
	if current == models.TeamRoleLead && req.Role != models.TeamRoleLead {
		leads, err := repo.CountTeamLeads(c.Request.Context(), teamID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
		if leads <= 1 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "A team must have at least one lead"})
			return
		}
	}

	if err := repo.SetTeamMemberRole(c.Request.Context(), teamID, userID, req.Role); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	member, err := repo.GetTeamMemberWithRole(c.Request.Context(), teamID, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, member)
}
