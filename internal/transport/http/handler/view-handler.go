package handler

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
)

type ViewHandler struct {
	userRepo  *repository.UserRepo
	viewRepo  *repository.ViewRepo
	validator *helpers.Validator
}

func NewViewHandler(
	userRepo *repository.UserRepo,
	viewRepo *repository.ViewRepo,
	validator *helpers.Validator,
) *ViewHandler {
	return &ViewHandler{
		userRepo:  userRepo,
		viewRepo:  viewRepo,
		validator: validator,
	}
}

// RegisterTeam adds the team view routes. r must be gated by TeamMember.
func (h *ViewHandler) RegisterTeam(r gin.IRouter) {
	g := r.Group("/views")
	g.GET("", h.GetViewsByTeamID)
	g.POST("", h.CreateView)
	g.PATCH("/:viewId", h.UpdateView)
	g.DELETE("/:viewId", h.DeleteView)
}

func (h *ViewHandler) GetViewsByTeamID(c *gin.Context) {
	t, ok := h.validateTeamInWorkspace(c)
	if !ok {
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	v, err := h.viewRepo.GetViewsByTeamID(c.Request.Context(), t.ID, currentUser.ID, c.Query("type"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, v)
}

func (h *ViewHandler) CreateView(c *gin.Context) {
	type CreateViewRequest struct {
		Name      string `json:"name" binding:"required"`
		Type      string `json:"type" binding:"required"`
		IsPrivate bool   `json:"isPrivate"`
		Payload   string `json:"payload" binding:"required"`
	}

	var req CreateViewRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	if !json.Valid([]byte(req.Payload)) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	t, ok := h.validateTeamInWorkspace(c)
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
		IsPrivate:   req.IsPrivate,
		Payload:     req.Payload,
		TeamID:      &t.ID,
		WorkspaceID: t.WorkspaceID,
	}
	model.CreatedByID = currentUser.ID

	v, err := h.viewRepo.CreateView(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, v)
}

func (h *ViewHandler) UpdateView(c *gin.Context) {
	var body map[string]json.RawMessage
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	v, _, ok := h.validateViewAccess(c)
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

	if raw, ok := body["isPrivate"]; ok {
		isPrivate, err := parseRequiredBoolJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		updates["is_private"] = isPrivate
	}

	updatedView, err := h.viewRepo.UpdateView(c.Request.Context(), v.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updatedView)
}

func (h *ViewHandler) DeleteView(c *gin.Context) {
	v, _, ok := h.validateViewAccess(c)
	if !ok {
		return
	}

	err := h.viewRepo.DeleteView(c.Request.Context(), v.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}

func (h *ViewHandler) validateTeamInWorkspace(c *gin.Context) (domain.Team, bool) {
	teamId := c.Param("teamId")
	if teamId == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return domain.Team{}, false
	}

	t, err := h.validator.ValidateTeamExist(c.Request.Context(), teamId)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return domain.Team{}, false
	}

	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return domain.Team{}, false
	}

	if t.WorkspaceID != w.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return domain.Team{}, false
	}

	return t, true
}

func (h *ViewHandler) validateViewAccess(c *gin.Context) (domain.View, domain.User, bool) {
	viewId := c.Param("viewId")
	if viewId == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return domain.View{}, domain.User{}, false
	}

	v, err := h.validator.ValidateViewExist(c.Request.Context(), viewId)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "View not found"})
		return domain.View{}, domain.User{}, false
	}

	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return domain.View{}, domain.User{}, false
	}

	if v.WorkspaceID != w.ID || v.TeamID == nil || v.TeamID.String() != c.Param("teamId") {
		c.JSON(http.StatusNotFound, gin.H{"error": "View not found"})
		return domain.View{}, domain.User{}, false
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return domain.View{}, domain.User{}, false
	}

	if v.IsPrivate && v.CreatedByID != currentUser.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "View not found"})
		return domain.View{}, domain.User{}, false
	}

	// Only the creator may modify or delete a view. The private-view check above
	// already 404s non-creators of private views, so this 403 only surfaces for
	// public (shared) views owned by someone else.
	if v.CreatedByID != currentUser.ID {
		c.JSON(http.StatusForbidden, gin.H{"error": "Only the creator can modify this view"})
		return domain.View{}, domain.User{}, false
	}

	return v, currentUser, true
}

func parseRequiredBoolJSON(raw json.RawMessage) (bool, error) {
	if helpers.IsJSONNull(raw) {
		return false, errors.New("field cannot be null")
	}

	var value bool
	if err := json.Unmarshal(raw, &value); err != nil {
		return false, err
	}

	return value, nil
}
