package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
)

func GetStatusesByWorkspaceID(c *gin.Context) {
	wID, err := utils.GetParamByKey(c, "workspaceID")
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

func CreateStatus(c *gin.Context) {
	type CreateStatusRequest struct {
		Name         string `json:"name" binding:"required"`
		StatusTypeID string `json:"statusTypeId" binding:"required"`
	}

	var req CreateStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	statusTypeID, err := uuid.Parse(req.StatusTypeID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	_, err = repo.GetStatusTypeById(c.Request.Context(), statusTypeID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	wId, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	_, err = repo.GetWorkspaceById(c.Request.Context(), wId)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	model := models.Status{
		Name:         req.Name,
		StatusTypeID: statusTypeID,
	}
	model.CreatedByID = currentUser.ID
	model.WorkspaceID = wId

	s, err := repo.CreateStatus(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, s)
}
