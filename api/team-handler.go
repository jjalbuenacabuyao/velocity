package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
)

func GetTeamsByWorkspaceID(c *gin.Context) {
	wID, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	t, err := repo.GetTeamsByWorkspaceID(c.Request.Context(), wID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, t)
}

func GetTeamsByWorkspaceAndUserID(c *gin.Context) {
	wIDstr := c.Query("workspaceId")
	if wIDstr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	wID, err := uuid.Parse(wIDstr)
	if wIDstr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	t, err := repo.GetTeamsByWorkspaceAndUserID(c.Request.Context(), wID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, t)
}

func Createteam(c *gin.Context) {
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

	wID, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	var members []models.User
	if len(req.MemberIDs) > 0 {
		m, err := helpers.ValidateWorkspaceMemberships(c.Request.Context(), wID, req.MemberIDs)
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
		WorkspaceID: wID,
		LeaderID:    &currentUser.ID,
		Members:     members,
	}
	model.CreatedByID = currentUser.ID

	team, err := repo.CreateTeam(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, team)
}
