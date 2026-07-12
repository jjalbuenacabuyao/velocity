package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
)

func GetSprintStatusesByWorkspaceID(c *gin.Context) {
	wID, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	sts, err := repo.GetSprintStatusesByWorkspaceID(c.Request.Context(), wID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, sts)
}

func CreateSprintStatus(c *gin.Context) {
	// Note: no `binding:"required"` on SprintStatusType — Draft is 0, which would
	// fail Gin's required check. The range is validated manually below.
	type CreateSprintStatusRequest struct {
		Name             string `json:"name" binding:"required"`
		Order            string `json:"order" binding:"required"`
		SprintStatusType int    `json:"sprintStatusType"`
		Color            string `json:"color" binding:"required"`
	}

	var req CreateSprintStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	if req.SprintStatusType < int(models.SprintStatusTypeDraft) || req.SprintStatusType > int(models.SprintStatusTypeDone) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	wId, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	model := models.SprintStatus{
		Name:             req.Name,
		Order:            req.Order,
		SprintStatusType: models.SprintStatusType(req.SprintStatusType),
		Color:            req.Color,
	}
	model.CreatedByID = currentUser.ID
	model.WorkspaceID = wId

	s, err := repo.CreateSprintStatus(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, s)
}

func UpdateSprintStatus(c *gin.Context) {
	type UpdateSprintStatusRequest struct {
		Name  string `json:"name"`
		Order string `json:"order"`
		Color string `json:"color"`
	}

	var req UpdateSprintStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	sprintStatusId := c.Param("sprintStatusId")
	if sprintStatusId == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	s, err := helpers.ValidateSprintStatusExistence(c.Request.Context(), sprintStatusId)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	updates := map[string]any{}
	if req.Name != "" {
		updates["name"] = req.Name
	}
	if req.Order != "" {
		updates["order"] = req.Order
	}
	if req.Color != "" {
		updates["color"] = req.Color
	}

	updatedSprintStatus, err := repo.UpdateSprintStatus(c.Request.Context(), s.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updatedSprintStatus)
}

func DeleteSprintStatus(c *gin.Context) {
	sprintStatusId := c.Param("sprintStatusId")
	if sprintStatusId == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	s, err := helpers.ValidateSprintStatusExistence(c.Request.Context(), sprintStatusId)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	err = repo.DeleteSprintStatus(c.Request.Context(), s.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}
