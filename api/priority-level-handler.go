package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
)

func GetPriorityLevelsByWorkspaceID(c *gin.Context) {
	wID, err := utils.GetWorkspaceIDParam(c)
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
		Name  string `json:"name" binding:"required,alpha"`
		Order string `json:"order" binding:"required,alpha"`
		Icon  string `json:"icon" binding:"required,alpha"`
	}

	var req CreatePriorityLevelRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	wId, err := utils.GetWorkspaceIDParam(c)
	_, wErr := repo.GetWorkspaceById(c.Request.Context(), wId);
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
