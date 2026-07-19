package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func GetPriorityLevelsByWorkspaceID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	pls, err := repo.GetPriorityLevelsByWorkspaceID(c.Request.Context(), w.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, pls)
}

func CreatePriorityLevel(c *gin.Context) {
	type CreatePriorityLevelRequest struct {
		Name  string `json:"name" binding:"required"`
		Order string `json:"order" binding:"required"`
		Icon  string `json:"icon" binding:"required"`
		Color string `json:"color" binding:"required"`
	}

	var req CreatePriorityLevelRequest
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

	model := models.PriorityLevel{
		Name:  req.Name,
		Order: req.Order,
		Icon:  req.Icon,
		Color: req.Color,
	}
	model.CreatedByID = currentUser.ID
	model.WorkspaceID = w.ID

	pl, err := repo.CreatePriorityLevel(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, pl)
}

func UpdatePriorityLevel(c *gin.Context) {
	type UpdatePriorityLevelRequest struct {
		Name  string `json:"name"`
		Order string `json:"order"`
		Icon  string `json:"icon"`
		Color string `json:"color"`
	}

	var req UpdatePriorityLevelRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	pl, err := helpers.ValidatePriorityLevelInWorkspace(c.Request.Context(), c.Param("priorityId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Priority level not found"})
		return
	}

	updates := map[string]any{}

	if req.Name != "" {
		updates["name"] = req.Name
	}
	if req.Order != "" {
		updates["order"] = req.Order
	}
	if req.Icon != "" {
		updates["icon"] = req.Icon
	}
	if req.Color != "" {
		updates["color"] = req.Color
	}

	p, err := repo.UpdatePriorityLevel(c.Request.Context(), pl.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, p)
}

func DeletePriorityLevel(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	pl, err := helpers.ValidatePriorityLevelInWorkspace(c.Request.Context(), c.Param("priorityId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Priority level not found"})
		return
	}

	err = repo.DeletePriorityLevel(c.Request.Context(), pl.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}
