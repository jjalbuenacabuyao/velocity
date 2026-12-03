package api

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	"github.com/jjalbuenacabuyao/velocity/realtime"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
	"gorm.io/gorm"
)

const (
	maxPageTitleLength = 255
	defaultPageTitle   = "Untitled"
)

func GetWorkspacePages(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	pages, err := repo.GetWorkspacePages(c.Request.Context(), w.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, pages)
}

// GetTeamPages is mounted inside the team group, so TeamMember() has already
// proven the caller may see this team.
func GetTeamPages(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	team, err := helpers.ValidateTeamInWorkspace(c.Request.Context(), c.Param("teamId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return
	}

	pages, err := repo.GetTeamPages(c.Request.Context(), team.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, pages)
}

func GetPageByID(c *gin.Context) {
	page, _, ok := requirePageAccess(c, func(a helpers.PageAccess) bool { return a.CanView })
	if !ok {
		return
	}

	c.JSON(http.StatusOK, page)
}

func CreatePage(c *gin.Context) {
	createPage(c, nil)
}

// CreateTeamPage is mounted inside the team group; the team param is already
// gated by TeamMember().
func CreateTeamPage(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	team, err := helpers.ValidateTeamInWorkspace(c.Request.Context(), c.Param("teamId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return
	}

	createPage(c, &team.ID)
}

func createPage(c *gin.Context, teamID *uuid.UUID) {
	type CreatePageRequest struct {
		Title   string `json:"title"`
		Content string `json:"content"`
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

	page := models.Page{
		Title:       title,
		Content:     utils.SanitizeRichText(req.Content),
		WorkspaceID: w.ID,
		TeamID:      teamID,
	}
	page.CreatedByID = currentUser.ID

	created, err := repo.CreatePage(c.Request.Context(), page)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, created)

	publishPageEvent(c.Request.Context(), w.ID, created)
}

func UpdatePage(c *gin.Context) {
	page, currentUser, ok := requirePageAccess(c, func(a helpers.PageAccess) bool { return a.CanEdit })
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

	updated, err := repo.UpdatePage(c.Request.Context(), page.ID, updates)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Page not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updated)

	publishPageEvent(c.Request.Context(), page.WorkspaceID, updated)
}

func DeletePage(c *gin.Context) {
	page, _, ok := requirePageAccess(c, func(a helpers.PageAccess) bool { return a.CanDelete })
	if !ok {
		return
	}

	if err := repo.DeletePage(c.Request.Context(), page); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Page not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)

	publishPageEvent(c.Request.Context(), page.WorkspaceID, page)
}

// requirePageAccess resolves the page from the route, checks the caller's
// permission with allow, and writes the response itself when either fails.
// Every denial is a 404, so a page the caller may not touch is
// indistinguishable from one that does not exist.
func requirePageAccess(
	c *gin.Context,
	allow func(helpers.PageAccess) bool,
) (models.Page, models.User, bool) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return models.Page{}, models.User{}, false
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return models.Page{}, models.User{}, false
	}

	page, err := helpers.ValidatePageInWorkspace(c.Request.Context(), c.Param("pageId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Page not found"})
		return models.Page{}, models.User{}, false
	}

	access, err := helpers.ResolvePageAccess(c.Request.Context(), w.ID, page, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return models.Page{}, models.User{}, false
	}

	if !allow(access) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Page not found"})
		return models.Page{}, models.User{}, false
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
func publishPageEvent(ctx context.Context, workspaceID uuid.UUID, page models.Page) {
	utils.Go(ctx, "page.updated", func(context.Context) {
		realtime.DefaultHub.PublishToWorkspace(workspaceID, "page:updated", gin.H{
			"pageId": page.ID,
			"teamId": page.TeamID,
		})
	})
}
