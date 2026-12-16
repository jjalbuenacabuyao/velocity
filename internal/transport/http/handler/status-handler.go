package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
)

type StatusHandler struct {
	statusRepo *repository.StatusRepo
	userRepo   *repository.UserRepo
	validator  *helpers.Validator
}

func NewStatusHandler(
	statusRepo *repository.StatusRepo,
	userRepo *repository.UserRepo,
	validator *helpers.Validator,
) *StatusHandler {
	return &StatusHandler{
		statusRepo: statusRepo,
		userRepo:   userRepo,
		validator:  validator,
	}
}

// Register adds the status routes to the workspace group. admin gates the writes.
func (h *StatusHandler) Register(r gin.IRouter, admin gin.HandlerFunc) {
	g := r.Group("/statuses")
	g.GET("", h.GetStatusesByWorkspaceID)
	g.POST("", admin, h.CreateStatus)
	g.PATCH("/:statusId", admin, h.UpdateStatus)
	g.DELETE("/:statusId", admin, h.DeleteStatus)
}

func (h *StatusHandler) GetStatusesByWorkspaceID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	sts, err := h.statusRepo.GetStatusesByWorkspaceID(c.Request.Context(), w.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, sts)
}

func (h *StatusHandler) CreateStatus(c *gin.Context) {
	// Note: no `binding:"required"` on StatusType — Backlog is 0, which would
	// fail Gin's required check. The range is validated manually below.
	type CreateStatusRequest struct {
		Name       string `json:"name" binding:"required"`
		Order      string `json:"order" binding:"required"`
		StatusType int    `json:"statusType"`
		Color      string `json:"color" binding:"required"`
	}

	var req CreateStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	if req.StatusType < int(domain.StatusTypeBacklog) || req.StatusType > int(domain.StatusTypeDuplicate) {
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

	model := domain.Status{
		Name:       req.Name,
		Order:      req.Order,
		StatusType: domain.StatusType(req.StatusType),
		Color:      req.Color,
	}
	model.CreatedByID = currentUser.ID
	model.WorkspaceID = w.ID

	s, err := h.statusRepo.CreateStatus(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, s)
}

func (h *StatusHandler) UpdateStatus(c *gin.Context) {
	type UpdateStatusRequest struct {
		Name  string `json:"name"`
		Order string `json:"order"`
		Color string `json:"color"`
	}

	var req UpdateStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	s, err := h.validator.ValidateStatusInWorkspace(c.Request.Context(), c.Param("statusId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Status not found"})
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

	updatedStatus, err := h.statusRepo.UpdateStatus(c.Request.Context(), s.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updatedStatus)
}

func (h *StatusHandler) DeleteStatus(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	s, err := h.validator.ValidateStatusInWorkspace(c.Request.Context(), c.Param("statusId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Status not found"})
		return
	}

	err = h.statusRepo.DeleteStatus(c.Request.Context(), s.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}
