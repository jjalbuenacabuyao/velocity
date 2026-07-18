package api

import (
	"context"
	"encoding/json"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	"github.com/jjalbuenacabuyao/velocity/realtime"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

// sprintRemoved is the realtime payload for a sprint that a client should drop
// from its cache. It carries only the id and team (never draft sprint data), so
// the client can locate the team-scoped sprint cache without any leak.
type sprintRemoved struct {
	ID     uuid.UUID `json:"id"`
	TeamID uuid.UUID `json:"teamId"`
}

// sprintVisibleToAll reports whether a sprint is visible to every workspace
// member. Draft sprints are private to their creator; everything else (including
// sprints with no status) is visible, matching the GET join filter in
// repository.GetSprintsByTeamID.
func sprintVisibleToAll(ctx context.Context, s models.Sprint) bool {
	if s.SprintStatusID == nil {
		return true
	}
	ss, err := repo.GetSprintStatusByID(ctx, *s.SprintStatusID)
	if err != nil {
		return true
	}
	return ss.SprintStatusType != models.SprintStatusTypeDraft
}

func GetSprintsByTeamID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	team, err := helpers.ValidateTeamExist(c.Request.Context(), c.Param("teamId"))
	if err != nil || team.WorkspaceID != w.ID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	s, err := repo.GetSprintsByTeamID(c.Request.Context(), team.ID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, s)
}

func GetSprintsWithDoneAndIssueCountByTeamID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	team, err := helpers.ValidateTeamExist(c.Request.Context(), c.Param("teamId"))
	if err != nil || team.WorkspaceID != w.ID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	s, err := repo.GetSprintsWithDoneAndIssueCountByTeamID(c.Request.Context(), team.ID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, s)
}

func CreateSprint(c *gin.Context) {
	type CreateSprintRequest struct {
		Title          string  `json:"title" binding:"required"`
		Description    string  `json:"description"`
		StartDate      *string `json:"startDate" binding:"omitempty"`
		EndDate        *string `json:"endDate" binding:"omitempty"`
		SprintStatusID *string `json:"sprintStatusId" binding:"omitempty"`
		Capacity       *int    `json:"capacity" binding:"omitempty"`
	}

	var req CreateSprintRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	team, err := helpers.ValidateTeamExist(c.Request.Context(), c.Param("teamId"))
	if err != nil || team.WorkspaceID != w.ID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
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

	if req.Capacity != nil && *req.Capacity < 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Capacity must not be negative"})
		return
	}

	model := models.Sprint{
		Title:       req.Title,
		Description: req.Description,
		StartDate:   startDate,
		EndDate:     endDate,
		Capacity:    req.Capacity,
		WorkspaceID: w.ID,
		TeamID:      team.ID,
	}
	model.CreatedByID = currentUser.ID

	// Assign the sprint status: an explicit one (validated to belong to the
	// workspace) if provided, otherwise default to the workspace's first Draft
	// status so new sprints start private to their creator.
	if req.SprintStatusID != nil && *req.SprintStatusID != "" {
		ss, err := helpers.ValidateSprintStatusExist(c.Request.Context(), *req.SprintStatusID)
		if err != nil || ss.WorkspaceID != w.ID {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		// A team may have at most one active sprint at a time.
		if ss.SprintStatusType == models.SprintStatusTypeActive {
			hasActive, err := repo.TeamHasActiveSprintExcept(c.Request.Context(), team.ID, uuid.Nil)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
				return
			}
			if hasActive {
				c.JSON(http.StatusBadRequest, gin.H{"error": "This team already has an active sprint"})
				return
			}
		}

		model.SprintStatusID = &ss.ID
	} else if draft, err := repo.GetFirstSprintStatusByType(c.Request.Context(), w.ID, models.SprintStatusTypeDraft); err == nil {
		model.SprintStatusID = &draft.ID
	}

	s, err := repo.CreateSprint(c.Request.Context(), model)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// New sprints default to Draft (private to the creator, who already has it
	// locally); only broadcast when the sprint is visible to everyone.
	if sprintVisibleToAll(c.Request.Context(), s) {
		realtime.DefaultHub.PublishToWorkspaceExcept(s.WorkspaceID, currentUser.ID, "sprint:upserted", s)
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

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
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

	if raw, ok := body["capacity"]; ok {
		capacity, err := parseOptionalIntJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		if capacity != nil && *capacity < 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Capacity must not be negative"})
			return
		}
		updates["capacity"] = capacity
	}

	if raw, ok := body["sprintStatusId"]; ok {
		sprintStatusIdStr, err := parseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		ss, err := helpers.ValidateSprintStatusExist(c.Request.Context(), sprintStatusIdStr)
		if err != nil || ss.WorkspaceID != s.WorkspaceID {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		// A team may have at most one active sprint at a time (excluding this one).
		if ss.SprintStatusType == models.SprintStatusTypeActive {
			hasActive, err := repo.TeamHasActiveSprintExcept(c.Request.Context(), s.TeamID, s.ID)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
				return
			}
			if hasActive {
				c.JSON(http.StatusBadRequest, gin.H{"error": "This team already has an active sprint"})
				return
			}
		}

		updates["sprint_status_id"] = ss.ID
	}

	updatedSprint, err := repo.UpdateSprint(c.Request.Context(), s.ID, updates)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	if sprintVisibleToAll(c.Request.Context(), updatedSprint) {
		realtime.DefaultHub.PublishToWorkspaceExcept(updatedSprint.WorkspaceID, currentUser.ID, "sprint:upserted", updatedSprint)
	} else {
		// Now private: hide it from everyone except its creator, who keeps it.
		realtime.DefaultHub.PublishToWorkspaceExcept(updatedSprint.WorkspaceID, updatedSprint.CreatedByID, "sprint:removed", sprintRemoved{ID: updatedSprint.ID, TeamID: updatedSprint.TeamID})
		realtime.DefaultHub.PublishToUser(updatedSprint.CreatedByID, "sprint:upserted", updatedSprint)
	}

	c.JSON(http.StatusOK, updatedSprint)
}

func DeleteSprint(c *gin.Context) {
	s, ok := validateSprintOwnership(c)
	if !ok {
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	if err := repo.DeleteSprint(c.Request.Context(), s.ID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// Id-only removal: a no-op for anyone who couldn't see the sprint, so no
	// draft payload leaks.
	realtime.DefaultHub.PublishToWorkspaceExcept(s.WorkspaceID, currentUser.ID, "sprint:removed", sprintRemoved{ID: s.ID, TeamID: s.TeamID})

	c.Status(http.StatusNoContent)
}

func validateSprintOwnership(c *gin.Context) (models.Sprint, bool) {
	sprintId := c.Param("sprintId")
	if sprintId == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return models.Sprint{}, false
	}

	s, err := helpers.ValidateSprintExist(c.Request.Context(), sprintId)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sprint not found"})
		return models.Sprint{}, false
	}

	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return models.Sprint{}, false
	}

	if s.WorkspaceID != w.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sprint not found"})
		return models.Sprint{}, false
	}

	// Sprints are team-scoped: the sprint must belong to the team in the route.
	if teamId := c.Param("teamId"); teamId != "" && s.TeamID.String() != teamId {
		c.JSON(http.StatusNotFound, gin.H{"error": "Sprint not found"})
		return models.Sprint{}, false
	}

	// Draft sprints are only accessible to their creator; hide from others as 404.
	if s.SprintStatusID != nil {
		currentUser, err := repo.GetCurrentUser(c.Request.Context())
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
			return models.Sprint{}, false
		}

		ss, err := repo.GetSprintStatusByID(c.Request.Context(), *s.SprintStatusID)
		if err == nil && ss.SprintStatusType == models.SprintStatusTypeDraft && s.CreatedByID != currentUser.ID {
			c.JSON(http.StatusNotFound, gin.H{"error": "Sprint not found"})
			return models.Sprint{}, false
		}
	}

	return s, true
}
