package api

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"gorm.io/gorm"
)

func GetCurrentUserWorkspaces(c *gin.Context) {
	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Workspaces not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	workspaces, err := repo.GetWorkspacesByMemberID(c.Request.Context(), currentUser.ID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Workspaces not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, workspaces)
}

func GetPriorityLevelsByWorkspaceID(c *gin.Context) {
	wID, err := getWorkspaceIDParam(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	pls, err := repo.GetPriorityLevelsByWorkspaceID(c.Request.Context(), wID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, pls)
}

func GetStatusesByWorkspaceID(c *gin.Context) {
	wID, err := getWorkspaceIDParam(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	sts, err := repo.GetStatusesByWorkspaceID(c.Request.Context(), wID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, sts)
}

func GetMembersByWorkspaceID(c *gin.Context) {
	wID, err := getWorkspaceIDParam(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	mbrs, err := repo.GetMembersByWorkspaceID(c.Request.Context(), wID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, mbrs)
}

func CreateWorkspace(c *gin.Context) {
	type CreateWorkspaceRequest struct {
		Name        string `json:"name" binding:"required,alpha"`
		Description string `json:"description" binding:"required,alpha"`
	}

	var req CreateWorkspaceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

  currentUser, err := repo.GetCurrentUser(c.Request.Context())
  if err != nil {
    c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
    return
  }

	workspaceModel := models.Workspace{
		Name:        req.Name,
		Description: req.Description,
	}

	workspace, err := repo.CreateWorkspace(c.Request.Context(), workspaceModel, currentUser)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, workspace)
}

func getWorkspaceIDParam(c *gin.Context) (uuid.UUID, error) {
	param := c.Param("workspaceID")
	if param == "" {
		return uuid.UUID{}, errors.New("Invalid workspace id")
	}

	wID, err := uuid.Parse(param)
	if err != nil {
		return uuid.UUID{}, err
	}

	return wID, nil
}
