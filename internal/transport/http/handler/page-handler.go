package handler

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/realtime"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
	"github.com/jjalbuenacabuyao/velocity/internal/utils"
	"gorm.io/gorm"
)

const (
	maxPageTitleLength = 255
	defaultPageTitle   = "Untitled"
)

type PageHandler struct {
	pageRepo    *repository.PageRepo
	userRepo    *repository.UserRepo
	validator   *helpers.Validator
	permissions *helpers.Permissions
	hub         *realtime.Hub
}

func NewPageHandler(
	pageRepo *repository.PageRepo,
	userRepo *repository.UserRepo,
	validator *helpers.Validator,
	permissions *helpers.Permissions,
	hub *realtime.Hub,
) *PageHandler {
	return &PageHandler{
		pageRepo:    pageRepo,
		userRepo:    userRepo,
		validator:   validator,
		permissions: permissions,
		hub:         hub,
	}
}

// Register adds the page routes to the workspace group.
//
// Detail, update and delete live here for both scopes — the page row already
// knows which team it belongs to, and the handlers re-check team membership
// themselves via ResolvePageAccess.
func (h *PageHandler) Register(r gin.IRouter) {
	g := r.Group("/pages")
	g.GET("", h.GetWorkspacePages)
	g.POST("", h.CreatePage)
	g.GET("/:pageId", h.GetPageByID)
	g.PATCH("/:pageId", h.UpdatePage)
	g.DELETE("/:pageId", h.DeletePage)
}

// RegisterTeam adds the team-scoped list and create. r must be gated by TeamMember.
func (h *PageHandler) RegisterTeam(r gin.IRouter) {
	g := r.Group("/pages")
	g.GET("", h.GetTeamPages)
	g.POST("", h.CreateTeamPage)
}

func (h *PageHandler) GetWorkspacePages(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	pages, err := h.pageRepo.GetWorkspacePages(c.Request.Context(), w.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, pages)
}

// GetTeamPages is mounted inside the team group, so TeamMember() has already
// proven the caller may see this team.
func (h *PageHandler) GetTeamPages(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	team, err := h.validator.ValidateTeamInWorkspace(c.Request.Context(), c.Param("teamId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return
	}

	pages, err := h.pageRepo.GetTeamPages(c.Request.Context(), team.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, pages)
}

func (h *PageHandler) GetPageByID(c *gin.Context) {
	page, _, ok := h.requirePageAccess(c, func(a helpers.PageAccess) bool { return a.CanView })
	if !ok {
		return
	}

	c.JSON(http.StatusOK, page)
}

func (h *PageHandler) CreatePage(c *gin.Context) {
	h.createPage(c, nil)
}

// CreateTeamPage is mounted inside the team group; the team param is already
// gated by TeamMember().
func (h *PageHandler) CreateTeamPage(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	team, err := h.validator.ValidateTeamInWorkspace(c.Request.Context(), c.Param("teamId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return
	}

	h.createPage(c, &team.ID)
}

func (h *PageHandler) createPage(c *gin.Context, teamID *uuid.UUID) {
	type CreatePageRequest struct {
		Title   string `json:"title"`
		Content string `json:"content"`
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

	var req CreatePageRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	title, err := normalizePageTitle(req.Title)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	page := domain.Page{
		Title:       title,
		Content:     utils.SanitizeRichText(req.Content),
		WorkspaceID: w.ID,
		TeamID:      teamID,
	}
	page.CreatedByID = currentUser.ID

	created, err := h.pageRepo.CreatePage(c.Request.Context(), page)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, created)

	h.publishPageEvent(c.Request.Context(), w.ID, created)
}

func (h *PageHandler) UpdatePage(c *gin.Context) {
	page, currentUser, ok := h.requirePageAccess(c, func(a helpers.PageAccess) bool { return a.CanEdit })
	if !ok {
		return
	}

	// Partial update: only the keys present in the body are touched.
	var body map[string]json.RawMessage
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	updates := map[string]any{}

	if raw, ok := body["title"]; ok {
		title, err := helpers.ParseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		normalized, err := normalizePageTitle(title)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["title"] = normalized
	}

	if raw, ok := body["content"]; ok {
		content, err := helpers.ParseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["content"] = utils.SanitizeRichText(content)
	}

	if len(updates) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	updates["updated_by_id"] = currentUser.ID

	updated, err := h.pageRepo.UpdatePage(c.Request.Context(), page.ID, updates)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Page not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updated)

	h.publishPageEvent(c.Request.Context(), page.WorkspaceID, updated)
}

func (h *PageHandler) DeletePage(c *gin.Context) {
	page, _, ok := h.requirePageAccess(c, func(a helpers.PageAccess) bool { return a.CanDelete })
	if !ok {
		return
	}

	if err := h.pageRepo.DeletePage(c.Request.Context(), page); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Page not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)

	h.publishPageEvent(c.Request.Context(), page.WorkspaceID, page)
}

// requirePageAccess resolves the page from the route, checks the caller's
// permission with allow, and writes the response itself when either fails.
// Every denial is a 404, so a page the caller may not touch is
// indistinguishable from one that does not exist.
func (h *PageHandler) requirePageAccess(
	c *gin.Context,
	allow func(helpers.PageAccess) bool,
) (domain.Page, domain.User, bool) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return domain.Page{}, domain.User{}, false
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return domain.Page{}, domain.User{}, false
	}

	page, err := h.validator.ValidatePageInWorkspace(c.Request.Context(), c.Param("pageId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Page not found"})
		return domain.Page{}, domain.User{}, false
	}

	access, err := h.permissions.ResolvePageAccess(c.Request.Context(), w.ID, page, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return domain.Page{}, domain.User{}, false
	}

	if !allow(access) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Page not found"})
		return domain.Page{}, domain.User{}, false
	}

	return page, currentUser, true
}

func normalizePageTitle(title string) (string, error) {
	trimmed := strings.TrimSpace(title)
	if trimmed == "" {
		return defaultPageTitle, nil
	}

	if len(trimmed) > maxPageTitleLength {
		return "", errors.New("title too long")
	}

	return trimmed, nil
}

// publishPageEvent nudges other viewers to refetch. The page body itself is
// never broadcast — subscribers re-read it through the API so permissions
// still apply.
func (h *PageHandler) publishPageEvent(ctx context.Context, workspaceID uuid.UUID, page domain.Page) {
	utils.Go(ctx, "page.updated", func(context.Context) {
		h.hub.PublishToWorkspace(workspaceID, "page:updated", gin.H{
			"pageId": page.ID,
			"teamId": page.TeamID,
		})
	})
}
