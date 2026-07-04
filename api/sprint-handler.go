package api

import (
	"encoding/json"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
)

func GetSprintsByWorkspaceID(c *gin.Context) {
	wID, err := utils.GetParamByKey(c, "workspaceID")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	s, err := repo.GetSprintsByWorkspaceID(c.Request.Context(), wID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, s)
}

func CreateSprint(c *gin.Context) {
	type CreateSprintRequest struct {
		Title       string  `json:"title" binding:"required"`
		Description string  `json:"description"`
		StartDate   *string `json:"startDate" binding:"omitempty"`
		EndDate     *string `json:"endDate" binding:"omitempty"`
	}

	var req CreateSprintRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	w, err := helpers.ValidateWorkspaceExistence(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	startDate, err := helpers.ParseOptionalDate(req.StartDate)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	endDate, err := helpers.ParseOptionalDate(req.EndDate)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	if startDate != nil && endDate != nil && endDate.Before(*startDate) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "End date must not be before start date"})
		return
	}

	model := models.Sprint{
		Title:       req.Title,
		Description: req.Description,
		StartDate:   startDate,
		EndDate:     endDate,
		WorkspaceID: w.ID,
	}
	model.CreatedByID = currentUser.ID

	s, err := repo.CreateSprint(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, s)
}

func UpdateSprint(c *gin.Context) {
	var body map[string]json.RawMessage
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	s, ok := validateSprintOwnership(c)
	if !ok {
		return
	}

	updates := map[string]any{}

	if raw, ok := body["title"]; ok {
		title, err := parseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["title"] = title
	}

	if raw, ok := body["description"]; ok {
		description, err := parseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["description"] = description
	}

	if raw, ok := body["startDate"]; ok {
		startDate, err := parseOptionalDateJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["start_date"] = startDate
	}

	if raw, ok := body["endDate"]; ok {
		endDate, err := parseOptionalDateJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["end_date"] = endDate
	}

	updatedSprint, err := repo.UpdateSprint(c.Request.Context(), s.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updatedSprint)
}

func DeleteSprint(c *gin.Context) {
	s, ok := validateSprintOwnership(c)
	if !ok {
		return
	}

	err := repo.DeleteSprint(c.Request.Context(), s.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}

func validateSprintOwnership(c *gin.Context) (models.Sprint, bool) {
	sprintId := c.Param("sprintId")
	if sprintId == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return models.Sprint{}, false
	}

	s, err := helpers.ValidateSprintExistence(c.Request.Context(), sprintId)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sprint not found"})
		return models.Sprint{}, false
	}

	w, err := helpers.ValidateWorkspaceExistence(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return models.Sprint{}, false
	}

	if s.WorkspaceID != w.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sprint not found"})
		return models.Sprint{}, false
	}

	return s, true
}
