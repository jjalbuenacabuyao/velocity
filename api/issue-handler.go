package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func GetIssuesByTeamID(c *gin.Context) {
	id := c.Param("teamId")
	t, err := helpers.ValidateTeamExistence(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	i, err := repo.GetIssuesByTeamID(c.Request.Context(), t.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, i)
}

func CreateIssue(c *gin.Context) {
	type CreateIssueRequest struct {
		Title           string  `json:"title" binding:"required"`
		Description     string  `json:"description" binding:"required"`
		Order           string  `json:"order" binding:"required"`
		StatusID        string  `json:"statusId" binding:"required"`
		StartDate       *string `json:"startDate"`
		DueDate         *string `json:"dueDate"`
		AssigneeID      *string `json:"assigneeId" binding:"omitempty"`
		PriorityLevelID *string `json:"priorityLevelId" binding:"omitempty"`
		ProjectID       *string `json:"projectId" binding:"omitempty"`
		SprintID        *string `json:"sprintId"`
		TeamID          string  `json:"teamId"`
	}

	var req CreateIssueRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	workspace, err := helpers.ValidateWorkspaceExistence(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	status, err := helpers.ValidateStatusExistence(c.Request.Context(), req.StatusID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	startDate, err := helpers.ParseOptionalDate(req.StartDate)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	dueDate, err := helpers.ParseOptionalDate(req.DueDate)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	var assigneeID *uuid.UUID
	if req.AssigneeID != nil {
		u, err := helpers.ValidateWorkspaceMembership(c.Request.Context(), workspace.ID, *req.AssigneeID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		assigneeID = &u.ID
	}

	var priorityLevelID *uuid.UUID
	if req.PriorityLevelID != nil {
		pl, err := helpers.ValidatePriorityLevelExistence(c.Request.Context(), *req.PriorityLevelID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		priorityLevelID = &pl.ID
	}

	var projectID *uuid.UUID
	if req.ProjectID != nil {
		p, err := helpers.ValidateProjectExistence(c.Request.Context(), *req.ProjectID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		projectID = &p.ID
	}

	sprintID, err := parseOptionalIssueUUID(req.SprintID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	team, err := helpers.ValidateTeamExistence(c.Request.Context(), req.TeamID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	issueKey, err := repo.GenerateNextIssueKey(c.Request.Context(), workspace.ID, team.TeamCode)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	issueModel := models.Issue{
		Title:           req.Title,
		Description:     req.Description,
		IssueKey:        issueKey,
		StartDate:       startDate,
		DueDate:         dueDate,
		Order:           req.Order,
		AssigneeID:      assigneeID,
		PriorityLevelID: priorityLevelID,
		ProjectID:       projectID,
		SprintID:        sprintID,
		StatusID:        status.ID,
		TeamID:          team.ID,
		WorkspaceID:     workspace.ID,
	}
	issueModel.CreatedByID = currentUser.ID

	issue, err := repo.CreateIssue(c.Request.Context(), issueModel)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, issue)
}

func parseOptionalIssueUUID(value *string) (*uuid.UUID, error) {
	if value == nil {
		return nil, nil
	}

	id, err := uuid.Parse(*value)
	if err != nil {
		return nil, err
	}

	return &id, nil
}
