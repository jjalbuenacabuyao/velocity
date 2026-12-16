package handler

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
)

type ProjectHandler struct {
	projectRepo *repository.ProjectRepo
	userRepo    *repository.UserRepo
	validator   *helpers.Validator
	permissions *helpers.Permissions
}

func NewProjectHandler(
	projectRepo *repository.ProjectRepo,
	userRepo *repository.UserRepo,
	validator *helpers.Validator,
	permissions *helpers.Permissions,
) *ProjectHandler {
	return &ProjectHandler{
		projectRepo: projectRepo,
		userRepo:    userRepo,
		validator:   validator,
		permissions: permissions,
	}
}

// Register adds the project routes to the workspace group.
func (h *ProjectHandler) Register(r gin.IRouter) {
	g := r.Group("/projects")
	g.GET("", h.GetProjectsByWorkspaceID)
	g.GET("/:projectId", h.GetProjectByID)
	g.POST("", h.CreateProject)
	g.PATCH("/:projectId", h.UpdateProject)
	g.DELETE("/:projectId", h.DeleteProject)
}

// RegisterTeam adds the team-scoped project routes. r must be gated by TeamMember.
func (h *ProjectHandler) RegisterTeam(r gin.IRouter) {
	g := r.Group("/projects")
	g.GET("", h.GetProjectsByTeamID)
	g.GET("/progress", h.GetProjectsWithDoneAndIssueCountByTeamID)
}

func (h *ProjectHandler) GetProjectByID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Resolves the project and confirms the workspace in one step, so a project
	// in another workspace is indistinguishable from a missing one.
	p, err := h.validator.ValidateProjectInWorkspace(c.Request.Context(), c.Param("projectId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Project not found"})
		return
	}

	c.JSON(http.StatusOK, p)
}

func (h *ProjectHandler) GetProjectsByWorkspaceID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	p, err := h.projectRepo.GetProjectsByWorkspaceID(c.Request.Context(), w.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, p)
}

func (h *ProjectHandler) GetProjectsByTeamID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	t, err := h.validator.ValidateTeamInWorkspace(c.Request.Context(), c.Param("teamId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return
	}

	p, err := h.projectRepo.GetProjectsByTeamID(c.Request.Context(), t.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, p)
}

func (h *ProjectHandler) GetProjectsWithDoneAndIssueCountByTeamID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	t, err := h.validator.ValidateTeamInWorkspace(c.Request.Context(), c.Param("teamId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Team not found"})
		return
	}

	p, err := h.projectRepo.GetProjectsWithDoneAndIssueCountByTeamID(c.Request.Context(), t.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, p)
}

func (h *ProjectHandler) CreateProject(c *gin.Context) {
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

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	team, err := h.validator.ValidateTeamInWorkspace(c.Request.Context(), req.TeamID, w.ID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	canManage, err := h.permissions.UserCanManageProjectTeam(c.Request.Context(), w.ID, currentUser.ID, team.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if !canManage {
		c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
		return
	}

	model := domain.Project{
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
		pl, err := h.validator.ValidatePriorityLevelInWorkspace(c.Request.Context(), *req.PriorityLevelID, w.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		model.PriorityLevelID = &pl.ID
	}

	p, err := h.projectRepo.CreateProject(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, p)
}

func (h *ProjectHandler) UpdateProject(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	p, err := h.validator.ValidateProjectInWorkspace(c.Request.Context(), c.Param("projectId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Project not found"})
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}
	
	canManage, err := h.permissions.UserCanManageProjectTeam(c.Request.Context(), w.ID, currentUser.ID, p.TeamID)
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
			_, err := h.validator.ValidatePriorityLevelInWorkspace(c.Request.Context(), priorityLevelID.String(), w.ID)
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

		team, err := h.validator.ValidateTeamInWorkspace(c.Request.Context(), teamID, w.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		// Reassigning a project: the caller must also lead the destination team,
		// so a lead can't hand a project to a team they don't lead.
		canManageNew, err := h.permissions.UserCanManageProjectTeam(c.Request.Context(), w.ID, currentUser.ID, team.ID)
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
		if _, err := h.projectRepo.UpdateProject(c.Request.Context(), p.ID, updates); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
	}

	updatedProject, err := h.projectRepo.GetProjectById(c.Request.Context(), p.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, updatedProject)
}

func (h *ProjectHandler) DeleteProject(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	p, err := h.validator.ValidateProjectInWorkspace(c.Request.Context(), c.Param("projectId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Project not found"})
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	canManage, err := h.permissions.UserCanManageProjectTeam(c.Request.Context(), w.ID, currentUser.ID, p.TeamID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if !canManage {
		c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
		return
	}

	err = h.projectRepo.DeleteProject(c.Request.Context(), p.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}
