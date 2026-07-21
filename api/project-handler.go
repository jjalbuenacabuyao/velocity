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
		StartDate       *string `json:"startDate" binding:"omitempty"`
		DueDate         *string `json:"dueDate" binding:"omitempty"`
		PriorityLevelID *string `json:"priorityLevelId" binding:"omitempty"`
		TeamID          string  `json:"teamId" binding:"required"`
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

	team, err := helpers.ValidateTeamInWorkspace(c.Request.Context(), req.TeamID, w.ID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	canManage, err := helpers.UserCanManageProjectTeam(c.Request.Context(), w.ID, currentUser.ID, team.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if !canManage {
		c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
		return
	}

	model := models.Project{
		Name:        req.Name,
		Description: req.Description,
		WorkspaceID: w.ID,
		TeamID:      team.ID,
	}
	model.CreatedByID = currentUser.ID

	if req.StartDate != nil && *req.StartDate != "" {
		parsedStartDate, err := time.Parse(time.RFC3339, *req.StartDate)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		model.StartDate = &parsedStartDate
	}

	if req.DueDate != nil && *req.DueDate != "" {
		parsedDueDate, err := time.Parse(time.RFC3339, *req.DueDate)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		model.DueDate = &parsedDueDate
	}

	if req.PriorityLevelID != nil && *req.PriorityLevelID != "" {
		pl, err := helpers.ValidatePriorityLevelInWorkspace(c.Request.Context(), *req.PriorityLevelID, w.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		model.PriorityLevelID = &pl.ID
	}

	p, err := repo.CreateProject(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, p)
}

func UpdateProject(c *gin.Context) {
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

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}
	
	canManage, err := helpers.UserCanManageProjectTeam(c.Request.Context(), w.ID, currentUser.ID, p.TeamID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if !canManage {
		c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
		return
	}

	var body map[string]json.RawMessage
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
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

	if raw, ok := body["description"]; ok {
		description, err := helpers.ParseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["description"] = description
	}

	if raw, ok := body["startDate"]; ok {
		startDate, err := helpers.ParseOptionalDateJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["start_date"] = startDate
	}

	if raw, ok := body["dueDate"]; ok {
		dueDate, err := helpers.ParseOptionalDateJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["due_date"] = dueDate
	}

	if raw, ok := body["priorityLevelId"]; ok {
		priorityLevelID, err := helpers.ParseOptionalUUIDJSON(raw)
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

	if raw, ok := body["teamId"]; ok {
		teamID, err := helpers.ParseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		team, err := helpers.ValidateTeamInWorkspace(c.Request.Context(), teamID, w.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		// Reassigning a project: the caller must also lead the destination team,
		// so a lead can't hand a project to a team they don't lead.
		canManageNew, err := helpers.UserCanManageProjectTeam(c.Request.Context(), w.ID, currentUser.ID, team.ID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
		if !canManageNew {
			c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
			return
		}

		updates["team_id"] = team.ID
	}

	if len(updates) > 0 {
		if _, err := repo.UpdateProject(c.Request.Context(), p.ID, updates); err != nil {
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

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	canManage, err := helpers.UserCanManageProjectTeam(c.Request.Context(), w.ID, currentUser.ID, p.TeamID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if !canManage {
		c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
		return
	}

	err = repo.DeleteProject(c.Request.Context(), p.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}
