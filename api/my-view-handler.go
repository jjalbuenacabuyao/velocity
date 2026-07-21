package api

import (
	"encoding/json"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

// Personal, team-less views owned by the current user, used by the "My Issues"
// page. Scoped by workspace (query param) + owner, mirroring GetMyIssues.

func GetMyViews(c *gin.Context) {
	wID, ok := parseWorkspaceQuery(c)
	if !ok {
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	v, err := repo.GetViewsByOwner(c.Request.Context(), wID, currentUser.ID, c.Query("type"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, v)
}

func CreateMyView(c *gin.Context) {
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

	wID, ok := parseWorkspaceQuery(c)
	if !ok {
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	model := models.View{
		Name:        req.Name,
		Type:        req.Type,
		IsPrivate:   true,
		Payload:     req.Payload,
		TeamID:      nil,
		WorkspaceID: wID,
	}
	model.CreatedByID = currentUser.ID

	v, err := repo.CreateView(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, v)
}

func UpdateMyView(c *gin.Context) {
	var body map[string]json.RawMessage
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	v, ok := validateMyViewAccess(c)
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

	updatedView, err := repo.UpdateView(c.Request.Context(), v.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updatedView)
}

func DeleteMyView(c *gin.Context) {
	v, ok := validateMyViewAccess(c)
	if !ok {
		return
	}

	if err := repo.DeleteView(c.Request.Context(), v.ID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}

// parseWorkspaceQuery reads the ?workspaceId= param and confirms the caller is a
// member of it. The /me routes sit outside the WorkspaceMember middleware, so
// they must prove membership themselves rather than trust the query param.
func parseWorkspaceQuery(c *gin.Context) (uuid.UUID, bool) {
	wIDstr := c.Query("workspaceId")
	if wIDstr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return uuid.UUID{}, false
	}

	wID, err := uuid.Parse(wIDstr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return uuid.UUID{}, false
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return uuid.UUID{}, false
	}

	if err := helpers.RequireWorkspaceMembership(c.Request.Context(), wID, currentUser.ID); err != nil {
		c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
		return uuid.UUID{}, false
	}

	return wID, true
}

func validateMyViewAccess(c *gin.Context) (models.View, bool) {
	wID, ok := parseWorkspaceQuery(c)
	if !ok {
		return models.View{}, false
	}

	viewId := c.Param("viewId")
	if viewId == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return models.View{}, false
	}

	v, err := helpers.ValidateViewExist(c.Request.Context(), viewId)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "View not found"})
		return models.View{}, false
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return models.View{}, false
	}

	if v.WorkspaceID != wID || v.TeamID != nil || v.CreatedByID != currentUser.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "View not found"})
		return models.View{}, false
	}

	return v, true
}
