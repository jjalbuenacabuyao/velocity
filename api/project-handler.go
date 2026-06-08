package api

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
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
		PriorityLevelID *string  `json:"priorityLevelId" binding:"omitempty,validPriorityLevelID"`
		TeamIDs         []string `json:"teamIds" binding:"validTeamIds"`
	}

  var req CreateProjectRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

  wID, err := utils.GetWorkspaceIDParam(c)
  if err != nil {
    c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
  }

  w, err := repo.GetWorkspaceById(c.Request.Context(), wID)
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
    id, err := uuid.Parse(*req.PriorityLevelID)
    if err != nil {
      c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		  return
    }

    pl, err := repo.GetPriorityLevelByID(c.Request.Context(), id)
    if err != nil {
      c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		  return
    }

    model.PriorityLevelID = &pl.ID
  }

  if len(req.TeamIDs) > 0 {
    uuids := make([]uuid.UUID, 0, len(req.TeamIDs))
    for _, id := range req.TeamIDs {
      i, err := uuid.Parse(id)
      if err != nil {
        c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		    return
      }
      uuids = append(uuids, i)
    }

    t, err := repo.GetTeamsByIDs(c.Request.Context(), uuids)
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
