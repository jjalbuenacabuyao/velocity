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

type TeamMemberHandler struct {
	teamMemberRepo *repository.TeamMemberRepo
	validator      *helpers.Validator
}

func NewTeamMemberHandler(teamMemberRepo *repository.TeamMemberRepo, validator *helpers.Validator) *TeamMemberHandler {
	return &TeamMemberHandler{
		teamMemberRepo: teamMemberRepo,
		validator:      validator,
	}
}

// RegisterTeam adds the team membership routes. r must be gated by TeamMember;
// manager gates the writes.
func (h *TeamMemberHandler) RegisterTeam(r gin.IRouter, manager gin.HandlerFunc) {
	g := r.Group("/members")
	g.GET("", h.GetTeamMembers)
	g.POST("", manager, h.AddTeamMember)
	g.PATCH("/:userId/role", manager, h.SetTeamMemberRole)
	g.DELETE("/:userId", manager, h.RemoveTeamMember)
}

// validateTeamMemberRoute resolves the route's team and confirms it belongs to
// the route's workspace, so a team can only ever be managed through the URL of
// the workspace that owns it.
func (h *TeamMemberHandler) validateTeamMemberRoute(c *gin.Context) (domain.Team, uuid.UUID, bool) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return domain.Team{}, uuid.Nil, false
	}

	t, err := h.validator.ValidateTeamInWorkspace(c.Request.Context(), c.Param("teamId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return domain.Team{}, uuid.Nil, false
	}

	return t, w.ID, true
}

func (h *TeamMemberHandler) GetTeamMembers(c *gin.Context) {
	team, _, ok := h.validateTeamMemberRoute(c)
	if !ok {
		return
	}

	members, err := h.teamMemberRepo.GetTeamMembers(c.Request.Context(), team.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, members)
}

func (h *TeamMemberHandler) AddTeamMember(c *gin.Context) {
	team, wID, ok := h.validateTeamMemberRoute(c)
	if !ok {
		return
	}
	teamID := team.ID

	var req struct {
		UserID string          `json:"userId" binding:"required"`
		Role   domain.TeamRole `json:"role" binding:"required"`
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
	user, err := h.validator.ValidateWorkspaceMembership(c.Request.Context(), wID, req.UserID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "User is not a workspace member"})
		return
	}

	isMember, err := h.teamMemberRepo.IsTeamMember(c.Request.Context(), teamID, user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if isMember {
		c.JSON(http.StatusConflict, gin.H{"error": "User is already a team member"})
		return
	}

	if err := h.teamMemberRepo.AddTeamMember(c.Request.Context(), teamID, user.ID, req.Role); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	member, err := h.teamMemberRepo.GetTeamMemberWithRole(c.Request.Context(), teamID, user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, member)
}

func (h *TeamMemberHandler) RemoveTeamMember(c *gin.Context) {
	team, _, ok := h.validateTeamMemberRoute(c)
	if !ok {
		return
	}
	teamID := team.ID

	userID, err := uuid.Parse(c.Param("userId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user id"})
		return
	}

	role, err := h.teamMemberRepo.GetTeamMemberRole(c.Request.Context(), teamID, userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Member not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Never let a team lose its last lead.
	if role == domain.TeamRoleLead {
		leads, err := h.teamMemberRepo.CountTeamLeads(c.Request.Context(), teamID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
		if leads <= 1 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Assign another lead before removing the last one"})
			return
		}
	}

	if err := h.teamMemberRepo.RemoveTeamMember(c.Request.Context(), teamID, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}

func (h *TeamMemberHandler) SetTeamMemberRole(c *gin.Context) {
	team, _, ok := h.validateTeamMemberRoute(c)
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
		Role domain.TeamRole `json:"role" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}
	if !req.Role.IsValid() {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid role"})
		return
	}

	current, err := h.teamMemberRepo.GetTeamMemberRole(c.Request.Context(), teamID, userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "The user must be a team member"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Demoting the current member away from lead must not orphan the team.
	if current == domain.TeamRoleLead && req.Role != domain.TeamRoleLead {
		leads, err := h.teamMemberRepo.CountTeamLeads(c.Request.Context(), teamID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
		if leads <= 1 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "A team must have at least one lead"})
			return
		}
	}

	if err := h.teamMemberRepo.SetTeamMemberRole(c.Request.Context(), teamID, userID, req.Role); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	member, err := h.teamMemberRepo.GetTeamMemberWithRole(c.Request.Context(), teamID, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, member)
}
