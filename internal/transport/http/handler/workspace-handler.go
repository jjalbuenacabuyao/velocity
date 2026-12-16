package handler

import (
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
	"gorm.io/gorm"
)

type WorkspaceHandler struct {
	userRepo            *repository.UserRepo
	workspaceMemberRepo *repository.WorkspaceMemberRepo
	workspaceRepo       *repository.WorkspaceRepo
}

func NewWorkspaceHandler(
	userRepo *repository.UserRepo,
	workspaceMemberRepo *repository.WorkspaceMemberRepo,
	workspaceRepo *repository.WorkspaceRepo,
) *WorkspaceHandler {
	return &WorkspaceHandler{
		userRepo:            userRepo,
		workspaceMemberRepo: workspaceMemberRepo,
		workspaceRepo:       workspaceRepo,
	}
}

// Register adds the workspace routes: workspaces is the collection group,
// workspace a single one gated by WorkspaceMember, and admin gates its writes.
func (h *WorkspaceHandler) Register(workspaces, workspace gin.IRouter, admin gin.HandlerFunc) {
	workspaces.POST("", h.CreateWorkspace)

	workspace.GET("", h.GetWorkspaceByID)
	workspace.PATCH("", admin, h.UpdateWorkspace)
	workspace.DELETE("", admin, h.DeleteWorkspace)
}

// RegisterMe adds the caller's workspace list.
func (h *WorkspaceHandler) RegisterMe(r gin.IRouter) {
	r.GET("/workspaces", h.GetCurrentUserWorkspaces)
}

// The WorkspaceMember middleware already loaded and vetted this workspace, so
// there is nothing left to fetch.
func (h *WorkspaceHandler) GetWorkspaceByID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, w)
}

func (h *WorkspaceHandler) DeleteWorkspace(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	if err := h.workspaceRepo.DeleteWorkspace(c.Request.Context(), w.ID); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Workspace not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}

func (h *WorkspaceHandler) UpdateWorkspace(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	type UpdateWorkspaceRequest struct {
		Name        *string `json:"name"`
		Description *string `json:"description"`
	}

	var req UpdateWorkspaceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	updates := map[string]any{}

	if req.Name != nil {
		name := strings.TrimSpace(*req.Name)
		if name == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Name is required"})
			return
		}
		updates["name"] = name
	}

	if req.Description != nil {
		updates["description"] = *req.Description
	}

	if len(updates) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	workspace, err := h.workspaceRepo.UpdateWorkspace(c.Request.Context(), w.ID, updates)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Workspace not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, workspace)
}

func (h *WorkspaceHandler) GetCurrentUserWorkspaces(c *gin.Context) {
	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Workspaces not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	workspaces, err := h.workspaceRepo.GetWorkspacesByMemberID(c.Request.Context(), currentUser.ID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Workspaces not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, workspaces)
}

func (h *WorkspaceHandler) CreateWorkspace(c *gin.Context) {
	type CreateWorkspaceRequest struct {
		Name        string `json:"name" binding:"required"`
		Description string `json:"description" binding:"required"`
	}

	var req CreateWorkspaceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	workspaceModel := domain.Workspace{
		Name:        req.Name,
		Description: req.Description,
	}
	workspaceModel.CreatedByID = currentUser.ID
	workspaceModel.Members = append(workspaceModel.Members, currentUser)
	workspaceModel.Statuses = defaultStatuses(currentUser.ID)
	workspaceModel.SprintStatuses = defaultSprintStatuses(currentUser.ID)
	workspaceModel.PriorityLevels = defaultPriorityLevels(currentUser.ID)
	workspaceModel.Tags = defaultTags(currentUser.ID)

	workspace, err := h.workspaceRepo.CreateWorkspace(c.Request.Context(), workspaceModel)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// The creator is added to workspace_user with the default 'member' role by
	// the many2many insert above; promote them to admin.
	if err := h.workspaceMemberRepo.SetMemberRole(c.Request.Context(), workspace.ID, currentUser.ID, domain.WorkspaceRoleAdmin); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, workspace)
}

// seedOrder builds the lexicographic order key for the i-th seeded row: 'm',
// 'n', 'o', ... The column is text and sorted byte-wise, so the keys have to be
// letters rather than digits. Starting at 'm' matches the client's
// generateLexicographicalOrder, which seeds an empty list with 'm' and bisects
// the '0'-'z' range from there — leaving room on both sides for reordering.
func seedOrder(i int) string {
	return string(rune('m' + i))
}

// Seed colors are names from the client's COLORS palette (color-mapping.ts).
// Anything outside that list falls back to gray in the UI.
var defaultStatusColors = map[domain.StatusType]string{
	domain.StatusTypeBacklog:    "gray",
	domain.StatusTypeInProgress: "amber",
	domain.StatusTypeDone:       "green",
	domain.StatusTypeCancelled:  "red",
	domain.StatusTypeDuplicate:  "purple",
}

func defaultStatuses(createdByID uuid.UUID) []domain.Status {
	statuses := make([]domain.Status, 0, len(domain.AllStatusTypes))
	for i, st := range domain.AllStatusTypes {
		s := domain.Status{
			Name:       st.String(),
			Order:      seedOrder(i),
			StatusType: st,
			Color:      defaultStatusColors[st],
		}
		s.CreatedByID = createdByID
		statuses = append(statuses, s)
	}

	return statuses
}

func defaultSprintStatuses(createdByID uuid.UUID) []domain.SprintStatus {
	defaults := []struct {
		Name             string
		SprintStatusType domain.SprintStatusType
		Color            string
	}{
		{"Draft", domain.SprintStatusTypeDraft, "gray"},
		{"Planning", domain.SprintStatusTypePlanning, "amber"},
		{"Active", domain.SprintStatusTypeActive, "blue"},
		{"Done", domain.SprintStatusTypeDone, "green"},
	}

	sprintStatuses := make([]domain.SprintStatus, 0, len(defaults))
	for i, d := range defaults {
		ss := domain.SprintStatus{
			Name:             d.Name,
			Order:            seedOrder(i),
			SprintStatusType: d.SprintStatusType,
			Color:            d.Color,
		}
		ss.CreatedByID = createdByID
		sprintStatuses = append(sprintStatuses, ss)
	}

	return sprintStatuses
}

func defaultPriorityLevels(createdByID uuid.UUID) []domain.PriorityLevel {
	levels := []struct {
		Name  string
		Icon  string
		Color string
	}{
		{"Immediate", "circle-alert", "red"},
		{"High", "chevrons-up", "orange"},
		{"Medium", "chevron-up", "amber"},
		{"Low", "chevron-down", "blue"},
	}

	priorityLevels := make([]domain.PriorityLevel, 0, len(levels))
	for i, l := range levels {
		pl := domain.PriorityLevel{
			Name:  l.Name,
			Order: seedOrder(i),
			Icon:  l.Icon,
			Color: l.Color,
		}
		pl.CreatedByID = createdByID
		priorityLevels = append(priorityLevels, pl)
	}

	return priorityLevels
}

// Tags have no order column, so they are seeded by name and color only.
func defaultTags(createdByID uuid.UUID) []domain.Tag {
	defaults := []struct {
		Name  string
		Color string
	}{
		{"Feature", "blue"},
		{"Request", "green"},
		{"Bug", "red"},
	}

	tags := make([]domain.Tag, 0, len(defaults))
	for _, d := range defaults {
		t := domain.Tag{
			Name:  d.Name,
			Color: d.Color,
		}
		t.CreatedByID = createdByID
		tags = append(tags, t)
	}

	return tags
}
