package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
)

type SprintStatusHandler struct {
	sprintStatusRepo *repository.SprintStatusRepo
	userRepo         *repository.UserRepo
	validator        *helpers.Validator
}

func NewSprintStatusHandler(
	sprintStatusRepo *repository.SprintStatusRepo,
	userRepo *repository.UserRepo,
	validator *helpers.Validator,
) *SprintStatusHandler {
	return &SprintStatusHandler{
		sprintStatusRepo: sprintStatusRepo,
		userRepo:         userRepo,
		validator:        validator,
	}
}

// Register adds the sprint status routes to the workspace group. admin gates the writes.
func (h *SprintStatusHandler) Register(r gin.IRouter, admin gin.HandlerFunc) {
	g := r.Group("/sprint-statuses")
	g.GET("", h.GetSprintStatusesByWorkspaceID)
	g.POST("", admin, h.CreateSprintStatus)
	g.PATCH("/:sprintStatusId", admin, h.UpdateSprintStatus)
	g.DELETE("/:sprintStatusId", admin, h.DeleteSprintStatus)
}

func (h *SprintStatusHandler) GetSprintStatusesByWorkspaceID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	sts, err := h.sprintStatusRepo.GetSprintStatusesByWorkspaceID(c.Request.Context(), w.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, sts)
}

func (h *SprintStatusHandler) CreateSprintStatus(c *gin.Context) {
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

	if req.SprintStatusType < int(domain.SprintStatusTypeDraft) || req.SprintStatusType > int(domain.SprintStatusTypeDone) {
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

	model := domain.SprintStatus{
		Name:             req.Name,
		Order:            req.Order,
		SprintStatusType: domain.SprintStatusType(req.SprintStatusType),
		Color:            req.Color,
	}
	model.CreatedByID = currentUser.ID
	model.WorkspaceID = w.ID

	s, err := h.sprintStatusRepo.CreateSprintStatus(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, s)
}

func (h *SprintStatusHandler) UpdateSprintStatus(c *gin.Context) {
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

	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	s, err := h.validator.ValidateSprintStatusInWorkspace(c.Request.Context(), c.Param("sprintStatusId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sprint status not found"})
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

	updatedSprintStatus, err := h.sprintStatusRepo.UpdateSprintStatus(c.Request.Context(), s.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updatedSprintStatus)
}

func (h *SprintStatusHandler) DeleteSprintStatus(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	s, err := h.validator.ValidateSprintStatusInWorkspace(c.Request.Context(), c.Param("sprintStatusId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sprint status not found"})
		return
	}

	err = h.sprintStatusRepo.DeleteSprintStatus(c.Request.Context(), s.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}
