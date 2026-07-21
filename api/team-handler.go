package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
	"gorm.io/gorm"
)

func GetTeamByID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	tID, err := utils.GetParamByKey(c, "teamId")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid team id"})
		return
	}

	t, err := repo.GetTeamByID(c.Request.Context(), tID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Don't leak that a team exists in another workspace.
	if t.WorkspaceID != w.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return
	}

	c.JSON(http.StatusOK, t)
}

func GetTeamsByWorkspaceID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	role, err := repo.GetMemberRole(c.Request.Context(), w.ID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Admins see every team; everyone else only the teams they belong to.
	var t []models.Team
	if role == models.WorkspaceRoleAdmin {
		t, err = repo.GetTeamsByWorkspaceID(c.Request.Context(), w.ID)
	} else {
		t, err = repo.GetTeamsByWorkspaceAndUserID(c.Request.Context(), w.ID, currentUser.ID)
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, t)
}

func GetTeamsByWorkspaceAndUserID(c *gin.Context) {
	wID, ok := parseWorkspaceQuery(c)
	if !ok {
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	role, err := repo.GetMemberRole(c.Request.Context(), wID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Admins have no team boundaries: their "my teams" is every team in the
	// workspace, so navigation and team pickers reach all of them.
	var t []models.Team
	if role == models.WorkspaceRoleAdmin {
		t, err = repo.GetTeamsByWorkspaceID(c.Request.Context(), wID)
	} else {
		t, err = repo.GetTeamsByWorkspaceAndUserID(c.Request.Context(), wID, currentUser.ID)
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, t)
}

// GetMyTeamRoles returns the current user's role in each team of the workspace
// they belong to, so the client can tell whether they lead a given team without
// querying every team's members (which it isn't allowed to do for teams it's
// not in).
func GetMyTeamRoles(c *gin.Context) {
	wID, ok := parseWorkspaceQuery(c)
	if !ok {
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	roles, err := repo.GetTeamRolesForUser(c.Request.Context(), wID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	type teamRole struct {
		TeamID uuid.UUID       `json:"teamId"`
		Role   models.TeamRole `json:"role"`
	}

	result := make([]teamRole, 0, len(roles))
	for teamID, role := range roles {
		result = append(result, teamRole{TeamID: teamID, Role: role})
	}

	c.JSON(http.StatusOK, result)
}

func CreateTeam(c *gin.Context) {
	type CreateTeamRequest struct {
		Name        string   `json:"name" binding:"required"`
		TeamCode    string   `json:"teamCode" binding:"required"`
		Description string   `json:"description" binding:"required"`
		MemberIDs   []string `json:"memberIds"`
	}

	var req CreateTeamRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	var members []models.User
	if len(req.MemberIDs) > 0 {
		m, err := helpers.ValidateWorkspaceMemberships(c.Request.Context(), w.ID, req.MemberIDs)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		members = m
	}
	members = append(members, currentUser)

	model := models.Team{
		Name:        req.Name,
		TeamCode:    req.TeamCode,
		Description: req.Description,
		WorkspaceID: w.ID,
		Members:     members,
	}
	model.CreatedByID = currentUser.ID

	team, err := repo.CreateTeam(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// The Members association seeds every row with the default "member" role;
	// promote the creator to lead.
	if err := repo.SetTeamMemberRole(c.Request.Context(), team.ID, currentUser.ID, models.TeamRoleLead); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, team)
}

func UpdateTeam(c *gin.Context) {
	var body map[string]json.RawMessage
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	t, err := helpers.ValidateTeamExist(c.Request.Context(), c.Param("teamId"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return
	}

	if t.WorkspaceID != w.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return
	}

	updates := map[string]any{}

	if raw, ok := body["name"]; ok {
		name, err := helpers.ParseRequiredStringJSON(raw)
		if err != nil || strings.TrimSpace(name) == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["name"] = name
	}

	if raw, ok := body["description"]; ok {
		description, err := helpers.ParseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["description"] = description
	}

	if len(updates) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "No valid fields to update"})
		return
	}

	team, err := repo.UpdateTeam(c.Request.Context(), t.ID, updates)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, team)
}

func DeleteTeam(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	t, err := helpers.ValidateTeamExist(c.Request.Context(), c.Param("teamId"))
	if err != nil || t.WorkspaceID != w.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return
	}

	if err := repo.DeleteTeam(c.Request.Context(), t.ID); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}
