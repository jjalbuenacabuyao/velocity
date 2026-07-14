package api

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
	"gorm.io/gorm"
)

func GetWorkspaceByID(c *gin.Context) {
	wID, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	w, err := repo.GetWorkspaceById(c.Request.Context(), wID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, w)
}

func DeleteWorkspace(c *gin.Context) {
	wID, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	if err := repo.DeleteWorkspace(c.Request.Context(), wID); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Workspace not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}

func UpdateWorkspace(c *gin.Context) {
	wID, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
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

	workspace, err := repo.UpdateWorkspace(c.Request.Context(), wID, updates)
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

func GetCurrentUserWorkspaces(c *gin.Context) {
	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Workspaces not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	workspaces, err := repo.GetWorkspacesByMemberID(c.Request.Context(), currentUser.ID)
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

func CreateWorkspace(c *gin.Context) {
	type CreateWorkspaceRequest struct {
		Name        string `json:"name" binding:"required"`
		Description string `json:"description" binding:"required"`
	}

	var req CreateWorkspaceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	workspaceModel := models.Workspace{
		Name:        req.Name,
		Description: req.Description,
	}
	workspaceModel.CreatedByID = currentUser.ID
	workspaceModel.Members = append(workspaceModel.Members, currentUser)
	workspaceModel.Statuses = defaultStatuses(currentUser.ID)
	workspaceModel.SprintStatuses = defaultSprintStatuses(currentUser.ID)
	workspaceModel.PriorityLevels = defaultPriorityLevels(currentUser.ID)

	workspace, err := repo.CreateWorkspace(c.Request.Context(), workspaceModel)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// The creator is added to workspace_user with the default 'member' role by
	// the many2many insert above; promote them to admin.
	if err := repo.SetMemberRole(c.Request.Context(), workspace.ID, currentUser.ID, models.WorkspaceRoleAdmin); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, workspace)
}

func defaultStatuses(createdByID uuid.UUID) []models.Status {
	statuses := make([]models.Status, 0, len(models.AllStatusTypes))
	for i, st := range models.AllStatusTypes {
		s := models.Status{
			Name:       st.String(),
			Order:      strconv.Itoa(i + 1),
			StatusType: st,
		}
		s.CreatedByID = createdByID
		statuses = append(statuses, s)
	}

	return statuses
}

func defaultSprintStatuses(createdByID uuid.UUID) []models.SprintStatus {
	defaults := []struct {
		Name             string
		SprintStatusType models.SprintStatusType
		Color            string
	}{
		{"Draft", models.SprintStatusTypeDraft, "gray"},
		{"Active", models.SprintStatusTypeActive, "blue"},
		{"Done", models.SprintStatusTypeDone, "green"},
	}

	sprintStatuses := make([]models.SprintStatus, 0, len(defaults))
	for i, d := range defaults {
		ss := models.SprintStatus{
			Name:             d.Name,
			Order:            strconv.Itoa(i + 1),
			SprintStatusType: d.SprintStatusType,
			Color:            d.Color,
		}
		ss.CreatedByID = createdByID
		sprintStatuses = append(sprintStatuses, ss)
	}

	return sprintStatuses
}

func defaultPriorityLevels(createdByID uuid.UUID) []models.PriorityLevel {
	levels := []struct {
		Name string
		Icon string
	}{
		{"Immediate", "circle-alert"},
		{"High", "chevrons-up"},
		{"Medium", "chevron-up"},
		{"Low", "chevron-down"},
	}

	priorityLevels := make([]models.PriorityLevel, 0, len(levels))
	for i, l := range levels {
		pl := models.PriorityLevel{
			Name:  l.Name,
			Order: strconv.Itoa(i + 1),
			Icon:  l.Icon,
		}
		pl.CreatedByID = createdByID
		priorityLevels = append(priorityLevels, pl)
	}

	return priorityLevels
}
