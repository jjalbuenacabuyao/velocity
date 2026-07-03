package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
)

func GetPriorityLevelsByWorkspaceID(c *gin.Context) {
	wID, err := utils.GetParamByKey(c, "workspaceID")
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

func CreatePriorityLevel(c *gin.Context) {
	type CreatePriorityLevelRequest struct {
		Name  string `json:"name" binding:"required"`
		Order string `json:"order" binding:"required"`
		Icon  string `json:"icon" binding:"required"`
	}

	var req CreatePriorityLevelRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	wId, err := utils.GetParamByKey(c, "workspaceID")
	_, wErr := repo.GetWorkspaceById(c.Request.Context(), wId)
	if err != nil || wErr != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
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
	}
	model.CreatedByID = currentUser.ID
	model.WorkspaceID = wId

	pl, err := repo.CreatePriorityLevel(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, pl)
}

func UpdatePriorityLevel(c *gin.Context) {
	type UpdatePriorityLevelRequest struct {
		Name string `json:"name"`
		Icon string `json:"icon"`
	}

	var req UpdatePriorityLevelRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	plID := c.Param("priorityId")
	if plID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	pl, err := helpers.ValidatePriorityLevelExistence(c.Request.Context(), plID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	_, err = helpers.ValidateWorkspaceExistence(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	updates := map[string]any{}

	if req.Name != "" {
		updates["name"] = req.Name
	}
	if req.Icon != "" {
		updates["icon"] = req.Icon
	}

	p, err := repo.UpdatePriorityLevel(c.Request.Context(), pl.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, p)
}

func DeletePriorityLevel(c *gin.Context) {
	plID := c.Param("priorityId")
	if plID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	pl, err := helpers.ValidatePriorityLevelExistence(c.Request.Context(), plID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	_, err = helpers.ValidateWorkspaceExistence(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	err = repo.DeletePriorityLevel(c.Request.Context(), pl.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}
