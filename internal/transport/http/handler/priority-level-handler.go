package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
)

type PriorityLevelHandler struct {
	priorityLevelRepo *repository.PriorityLevelRepo
	userRepo          *repository.UserRepo
	validator         *helpers.Validator
}

func NewPriorityLevelHandler(
	priorityLevelRepo *repository.PriorityLevelRepo,
	userRepo *repository.UserRepo,
	validator *helpers.Validator,
) *PriorityLevelHandler {
	return &PriorityLevelHandler{
		priorityLevelRepo: priorityLevelRepo,
		userRepo:          userRepo,
		validator:         validator,
	}
}

// Register adds the priority level routes to the workspace group. admin gates the writes.
func (h *PriorityLevelHandler) Register(r gin.IRouter, admin gin.HandlerFunc) {
	g := r.Group("/priority-levels")
	g.GET("", h.GetPriorityLevelsByWorkspaceID)
	g.POST("", admin, h.CreatePriorityLevel)
	g.PATCH("/:priorityId", admin, h.UpdatePriorityLevel)
	g.DELETE("/:priorityId", admin, h.DeletePriorityLevel)
}

func (h *PriorityLevelHandler) GetPriorityLevelsByWorkspaceID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	pls, err := h.priorityLevelRepo.GetPriorityLevelsByWorkspaceID(c.Request.Context(), w.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, pls)
}

func (h *PriorityLevelHandler) CreatePriorityLevel(c *gin.Context) {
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

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	model := domain.PriorityLevel{
		Name:  req.Name,
		Order: req.Order,
		Icon:  req.Icon,
		Color: req.Color,
	}
	model.CreatedByID = currentUser.ID
	model.WorkspaceID = w.ID

	pl, err := h.priorityLevelRepo.CreatePriorityLevel(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, pl)
}

func (h *PriorityLevelHandler) UpdatePriorityLevel(c *gin.Context) {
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

	pl, err := h.validator.ValidatePriorityLevelInWorkspace(c.Request.Context(), c.Param("priorityId"), w.ID)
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

	p, err := h.priorityLevelRepo.UpdatePriorityLevel(c.Request.Context(), pl.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, p)
}

func (h *PriorityLevelHandler) DeletePriorityLevel(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	pl, err := h.validator.ValidatePriorityLevelInWorkspace(c.Request.Context(), c.Param("priorityId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Priority level not found"})
		return
	}

	err = h.priorityLevelRepo.DeletePriorityLevel(c.Request.Context(), pl.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}
