package api

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func GetProjectByID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Resolves the project and confirms the workspace in one step, so a project
	// in another workspace is indistinguishable from a missing one.
	p, err := helpers.ValidateProjectInWorkspace(c.Request.Context(), c.Param("projectId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Project not found"})
		return
	}

	c.JSON(http.StatusOK, p)
}

func GetProjectsByWorkspaceID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	p, err := repo.GetProjectsByWorkspaceID(c.Request.Context(), w.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, p)
}

func GetProjectsByTeamID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	t, err := helpers.ValidateTeamInWorkspace(c.Request.Context(), c.Param("teamId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return
	}

	p, err := repo.GetProjectsByTeamID(c.Request.Context(), t.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, p)
}

func GetProjectsWithDoneAndIssueCountByTeamID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	t, err := helpers.ValidateTeamInWorkspace(c.Request.Context(), c.Param("teamId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return
	}

	p, err := repo.GetProjectsWithDoneAndIssueCountByTeamID(c.Request.Context(), t.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, p)
}

func CreateProject(c *gin.Context) {
	type CreateProjectRequest struct {
		Name            string   `json:"name" binding:"required"`
		Description     string   `json:"description" binding:"required"`
		TargetDate      *string  `json:"targetDate" binding:"omitempty"`
		PriorityLevelID *string  `json:"priorityLevelId" binding:"omitempty"`
		TeamIDs         []string `json:"teamIds"`
	}

	var req CreateProjectRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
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

	model := models.Project{
		Name:        req.Name,
		Description: req.Description,
		WorkspaceID: w.ID,
	}
	model.CreatedByID = currentUser.ID

	if req.TargetDate != nil && *req.TargetDate != "" {
		parsedTargetDate, err := time.Parse(time.RFC3339, *req.TargetDate)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		model.TargetDate = &parsedTargetDate
	}

	if req.PriorityLevelID != nil && *req.PriorityLevelID != "" {
		pl, err := helpers.ValidatePriorityLevelInWorkspace(c.Request.Context(), *req.PriorityLevelID, w.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		model.PriorityLevelID = &pl.ID
	}

	if len(req.TeamIDs) > 0 {
		t, err := helpers.ValidateTeamsInWorkspace(c.Request.Context(), req.TeamIDs, w.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		model.Teams = t
	}

	p, err := repo.CreateProject(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, p)
}

func UpdateProject(c *gin.Context) {
	var body map[string]json.RawMessage
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	p, err := helpers.ValidateProjectInWorkspace(c.Request.Context(), c.Param("projectId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Project not found"})
		return
	}

	updates := map[string]any{}

	if raw, ok := body["name"]; ok {
		name, err := parseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["name"] = name
	}

	if raw, ok := body["description"]; ok {
		description, err := parseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["description"] = description
	}

	if raw, ok := body["targetDate"]; ok {
		targetDate, err := parseOptionalDateJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["target_date"] = targetDate
	}

	if raw, ok := body["priorityLevelId"]; ok {
		priorityLevelID, err := parseOptionalUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		if priorityLevelID != nil {
			_, err := helpers.ValidatePriorityLevelInWorkspace(c.Request.Context(), priorityLevelID.String(), w.ID)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
				return
			}
		}

		updates["priority_level_id"] = priorityLevelID
	}

	var teams []models.Team
	hasTeams := false
	if raw, ok := body["teamIds"]; ok {
		var teamIds []string
		if err := json.Unmarshal(raw, &teamIds); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		if len(teamIds) > 0 {
			validatedTeams, err := helpers.ValidateTeamsInWorkspace(c.Request.Context(), teamIds, w.ID)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
				return
			}
			teams = validatedTeams
		}
		hasTeams = true
	}

	if len(updates) > 0 {
		if _, err := repo.UpdateProject(c.Request.Context(), p.ID, updates); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
	}

	if hasTeams {
		if err := repo.SetProjectTeams(c.Request.Context(), p.ID, teams); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
	}

	updatedProject, err := repo.GetProjectById(c.Request.Context(), p.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updatedProject)
}

func DeleteProject(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	p, err := helpers.ValidateProjectInWorkspace(c.Request.Context(), c.Param("projectId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Project not found"})
		return
	}

	err = repo.DeleteProject(c.Request.Context(), p.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}
