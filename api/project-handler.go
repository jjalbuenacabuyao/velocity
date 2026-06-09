package api

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
)

func GetProjectsByWorkspaceID(c *gin.Context) {
	wID, err := utils.GetWorkspaceIDParam(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	p, err := repo.GetProjectsByWorkspaceID(c.Request.Context(), wID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, p)
}

func CreateProject(c *gin.Context) {
	type CreateProjectRequest struct {
		Name            string   `json:"name" binding:"required"`
		Description     string   `json:"description" binding:"required"`
		TargetDate      *string  `json:"targetDate" binding:"omitempty"`
		PriorityLevelID *string  `json:"priorityLevelId" binding:"omitempty"`
		TeamIDs         []string `json:"teamIds"`
	}

  var req CreateProjectRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

  w, err := helpers.ValidateWorkspaceExistence(c)
  if err != nil {
    c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
  }
  
  model := models.Project{
    Name: req.Name,
    Description: req.Description,
    WorkspaceID: w.ID,
  }

  if req.TargetDate != nil && *req.TargetDate != "" {
    parsedTargetDate, err := time.Parse(time.RFC3339, *req.TargetDate)
    if err != nil {
      c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		  return
    }
    model.TargetDate = &parsedTargetDate
  }
  
  if req.PriorityLevelID != nil && *req.PriorityLevelID != "" {
    pl, err := helpers.ValidatePriorityLevelExistence(c.Request.Context(), *req.PriorityLevelID)
    if err != nil {
      c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		  return
    }
    model.PriorityLevelID = &pl.ID
  }

  if len(req.TeamIDs) > 0 {
    t, err := helpers.ValidateTeamsExixtence(c.Request.Context(), req.TeamIDs)
    if err != nil {
      c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		  return
    }
    model.Teams = t
  }

  p, err := repo.CreateProject(c.Request.Context(), model)
  if err != nil {
    c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
  }

  c.JSON(http.StatusCreated, p)
}
