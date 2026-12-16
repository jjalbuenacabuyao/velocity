package handler

import (
	"encoding/json"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
)

// Personal, team-less views owned by the current user, used by the "My Issues"
// page. Scoped by workspace (query param) + owner, mirroring GetMyIssues.

type MyViewHandler struct {
	userRepo  *repository.UserRepo
	viewRepo  *repository.ViewRepo
	validator *helpers.Validator
	checks    requestChecks
}

func NewMyViewHandler(
	userRepo *repository.UserRepo,
	viewRepo *repository.ViewRepo,
	validator *helpers.Validator,
	permissions *helpers.Permissions,
) *MyViewHandler {
	return &MyViewHandler{
		userRepo:  userRepo,
		viewRepo:  viewRepo,
		validator: validator,
		checks:    requestChecks{userRepo: userRepo, permissions: permissions},
	}
}

// RegisterMe adds the caller's personal view routes.
func (h *MyViewHandler) RegisterMe(r gin.IRouter) {
	g := r.Group("/views")
	g.GET("", h.GetMyViews)
	g.POST("", h.CreateMyView)
	g.PATCH("/:viewId", h.UpdateMyView)
	g.DELETE("/:viewId", h.DeleteMyView)
}

func (h *MyViewHandler) GetMyViews(c *gin.Context) {
	wID, ok := h.checks.parseWorkspaceQuery(c)
	if !ok {
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	v, err := h.viewRepo.GetViewsByOwner(c.Request.Context(), wID, currentUser.ID, c.Query("type"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, v)
}

func (h *MyViewHandler) CreateMyView(c *gin.Context) {
	type CreateMyViewRequest struct {
		Name    string `json:"name" binding:"required"`
		Type    string `json:"type" binding:"required"`
		Payload string `json:"payload" binding:"required"`
	}

	var req CreateMyViewRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	if !json.Valid([]byte(req.Payload)) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	wID, ok := h.checks.parseWorkspaceQuery(c)
	if !ok {
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	model := domain.View{
		Name:        req.Name,
		Type:        req.Type,
		IsPrivate:   true,
		Payload:     req.Payload,
		TeamID:      nil,
		WorkspaceID: wID,
	}
	model.CreatedByID = currentUser.ID

	v, err := h.viewRepo.CreateView(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, v)
}

func (h *MyViewHandler) UpdateMyView(c *gin.Context) {
	var body map[string]json.RawMessage
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	v, ok := h.validateMyViewAccess(c)
	if !ok {
		return
	}

	updates := map[string]any{}

	if raw, ok := body["name"]; ok {
		name, err := helpers.ParseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["name"] = name
	}

	if raw, ok := body["payload"]; ok {
		payload, err := helpers.ParseRequiredStringJSON(raw)
		if err != nil || !json.Valid([]byte(payload)) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["payload"] = payload
	}

	updatedView, err := h.viewRepo.UpdateView(c.Request.Context(), v.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updatedView)
}

func (h *MyViewHandler) DeleteMyView(c *gin.Context) {
	v, ok := h.validateMyViewAccess(c)
	if !ok {
		return
	}

	if err := h.viewRepo.DeleteView(c.Request.Context(), v.ID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}

func (h *MyViewHandler) validateMyViewAccess(c *gin.Context) (domain.View, bool) {
	wID, ok := h.checks.parseWorkspaceQuery(c)
	if !ok {
		return domain.View{}, false
	}

	viewId := c.Param("viewId")
	if viewId == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return domain.View{}, false
	}

	v, err := h.validator.ValidateViewExist(c.Request.Context(), viewId)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "View not found"})
		return domain.View{}, false
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return domain.View{}, false
	}

	if v.WorkspaceID != wID || v.TeamID != nil || v.CreatedByID != currentUser.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "View not found"})
		return domain.View{}, false
	}

	return v, true
}
