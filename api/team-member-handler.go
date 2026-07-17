package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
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
		UserID string `json:"userId" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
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

	if err := repo.AddTeamMember(c.Request.Context(), teamID, user.ID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	member, err := repo.GetTeamMemberWithLeader(c.Request.Context(), teamID, user.ID)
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

	isMember, err := repo.IsTeamMember(c.Request.Context(), teamID, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if !isMember {
		c.JSON(http.StatusNotFound, gin.H{"error": "Member not found"})
		return
	}

	leaderID, err := repo.GetTeamLeaderID(c.Request.Context(), teamID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if leaderID != nil && *leaderID == userID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Reassign the team leader before removing them"})
		return
	}

	if err := repo.RemoveTeamMember(c.Request.Context(), teamID, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}

func SetTeamLeader(c *gin.Context) {
	team, _, ok := validateTeamMemberRoute(c)
	if !ok {
		return
	}
	teamID := team.ID

	var req struct {
		UserID string `json:"userId" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	userID, err := uuid.Parse(req.UserID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user id"})
		return
	}

	// The new leader must be a member of the team.
	isMember, err := repo.IsTeamMember(c.Request.Context(), teamID, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if !isMember {
		c.JSON(http.StatusBadRequest, gin.H{"error": "The leader must be a team member"})
		return
	}

	if err := repo.SetTeamLeader(c.Request.Context(), teamID, userID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	member, err := repo.GetTeamMemberWithLeader(c.Request.Context(), teamID, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, member)
}
