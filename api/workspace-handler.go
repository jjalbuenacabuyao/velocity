package api

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
	"gorm.io/gorm"
)

func GetWorkspaceByID(c *gin.Context) {
	wID, err := utils.GetWorkspaceIDParam(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	w, err := repo.GetWorkspaceById(c.Request.Context(), wID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, w)
}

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
	workspaceModel.CreatedByID = currentUser.ID
	workspaceModel.Members = append(workspaceModel.Members, currentUser)

	workspace, err := repo.CreateWorkspace(c.Request.Context(), workspaceModel)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, workspace)
}
