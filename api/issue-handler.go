package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"gorm.io/gorm"
)

func GetIssueByID(c *gin.Context) {
	id := c.Param("issueId")
	if id == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	_, err := helpers.ValidateWorkspaceExistence(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	iUuid, err := uuid.Parse(id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	i, err := repo.GetIssueByIDWithPreload(
		c.Request.Context(),
		iUuid,
		repo.IssueDetailTags,
		repo.IssueDetailParentIssue,
		repo.IssueDetailSubIssues,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, i)
}

func GetIssuesByTeamID(c *gin.Context) {
	id := c.Param("teamId")
	t, err := helpers.ValidateTeamExistence(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	i, err := repo.GetIssuesByTeamID(c.Request.Context(), t.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, i)
}

func GetSubIssues(c *gin.Context) {
	id := c.Param("issueId")
	if id == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	_, err := helpers.ValidateWorkspaceExistence(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	i, err := helpers.ValidateIssueExistence(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	s, err := repo.GetSubIssues(c.Request.Context(), i.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, s)
}

func CreateIssue(c *gin.Context) {
	type CreateIssueRequest struct {
		Title           string  `json:"title" binding:"required"`
		Description     string  `json:"description" binding:"required"`
		Order           string  `json:"order" binding:"required"`
		StatusID        string  `json:"statusId" binding:"required"`
		ParentIssueID   *string `json:"parentIssueId"`
		StartDate       *string `json:"startDate"`
		DueDate         *string `json:"dueDate"`
		AssigneeID      *string `json:"assigneeId" binding:"omitempty"`
		PriorityLevelID *string `json:"priorityLevelId" binding:"omitempty"`
		ProjectID       *string `json:"projectId" binding:"omitempty"`
		SprintID        *string `json:"sprintId"`
		TeamID          string  `json:"teamId"`
	}

	var req CreateIssueRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	workspace, err := helpers.ValidateWorkspaceExistence(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	status, err := helpers.ValidateStatusExistence(c.Request.Context(), req.StatusID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	startDate, err := helpers.ParseOptionalDate(req.StartDate)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	dueDate, err := helpers.ParseOptionalDate(req.DueDate)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	var assigneeID *uuid.UUID
	if req.AssigneeID != nil {
		u, err := helpers.ValidateWorkspaceMembership(c.Request.Context(), workspace.ID, *req.AssigneeID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		assigneeID = &u.ID
	}

	var priorityLevelID *uuid.UUID
	if req.PriorityLevelID != nil {
		pl, err := helpers.ValidatePriorityLevelExistence(c.Request.Context(), *req.PriorityLevelID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		priorityLevelID = &pl.ID
	}

	var projectID *uuid.UUID
	if req.ProjectID != nil {
		p, err := helpers.ValidateProjectExistence(c.Request.Context(), *req.ProjectID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		projectID = &p.ID
	}

	var parentIssueID *uuid.UUID
	if req.ParentIssueID != nil {
		parentIssue, err := helpers.ValidateIssueExistence(c.Request.Context(), *req.ParentIssueID)
		if err != nil || parentIssue.WorkspaceID != workspace.ID {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		parentIssueID = &parentIssue.ID
	}

	sprintID, err := parseOptionalIssueUUID(req.SprintID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	team, err := helpers.ValidateTeamExistence(c.Request.Context(), req.TeamID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	issueKey, err := repo.GenerateNextIssueKey(c.Request.Context(), workspace.ID, team.TeamCode)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	issueModel := models.Issue{
		Title:           req.Title,
		Description:     req.Description,
		IssueKey:        issueKey,
		StartDate:       startDate,
		DueDate:         dueDate,
		Order:           req.Order,
		ParentIssueID:   parentIssueID,
		AssigneeID:      assigneeID,
		PriorityLevelID: priorityLevelID,
		ProjectID:       projectID,
		SprintID:        sprintID,
		StatusID:        status.ID,
		TeamID:          team.ID,
		WorkspaceID:     workspace.ID,
	}
	issueModel.CreatedByID = currentUser.ID

	issue, err := repo.CreateIssue(c.Request.Context(), issueModel)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, issue)
}

func UpdateIssue(c *gin.Context) {
	issueID, err := uuid.Parse(c.Param("issueId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	workspace, err := helpers.ValidateWorkspaceExistence(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	issue, err := repo.GetIssueByID(c.Request.Context(), issueID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	if issue.WorkspaceID != workspace.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	var req map[string]json.RawMessage
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	updates := map[string]any{}

	if raw, ok := req["title"]; ok {
		title, err := parseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["title"] = title
	}

	if raw, ok := req["description"]; ok {
		description, err := parseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["description"] = description
	}

	if raw, ok := req["order"]; ok {
		order, err := parseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["order"] = order
	}

	if raw, ok := req["startDate"]; ok {
		startDate, err := parseOptionalDateJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["start_date"] = startDate
	}

	if raw, ok := req["dueDate"]; ok {
		dueDate, err := parseOptionalDateJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["due_date"] = dueDate
	}

	if raw, ok := req["assigneeId"]; ok {
		assigneeID, err := parseOptionalUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		if assigneeID != nil {
			u, err := helpers.ValidateWorkspaceMembership(c.Request.Context(), issue.WorkspaceID, assigneeID.String())
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
				return
			}
			assigneeID = &u.ID
		}
		updates["assignee_id"] = assigneeID
	}

	if raw, ok := req["priorityLevelId"]; ok {
		priorityLevelID, err := parseOptionalUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		if priorityLevelID != nil {
			pl, err := helpers.ValidatePriorityLevelExistence(c.Request.Context(), priorityLevelID.String())
			if err != nil || pl.WorkspaceID != issue.WorkspaceID {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
				return
			}
			priorityLevelID = &pl.ID
		}
		updates["priority_level_id"] = priorityLevelID
	}

	if raw, ok := req["projectId"]; ok {
		projectID, err := parseOptionalUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		if projectID != nil {
			p, err := helpers.ValidateProjectExistence(c.Request.Context(), projectID.String())
			if err != nil || p.WorkspaceID != issue.WorkspaceID {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
				return
			}
			projectID = &p.ID
		}
		updates["project_id"] = projectID
	}

	if raw, ok := req["sprintId"]; ok {
		sprintID, err := parseOptionalUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		if sprintID != nil {
			s, err := helpers.ValidateSprintExistence(c.Request.Context(), sprintID.String())
			if err != nil || s.WorkspaceID != issue.WorkspaceID {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
				return
			}
			sprintID = &s.ID
		}
		updates["sprint_id"] = sprintID
	}

	if raw, ok := req["statusId"]; ok {
		statusID, err := parseRequiredUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		status, err := helpers.ValidateStatusExistence(c.Request.Context(), statusID.String())
		if err != nil || status.WorkspaceID != issue.WorkspaceID {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["status_id"] = status.ID
	}

	if raw, ok := req["teamId"]; ok {
		teamID, err := parseRequiredUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		team, err := helpers.ValidateTeamExistence(c.Request.Context(), teamID.String())
		if err != nil || team.WorkspaceID != issue.WorkspaceID {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["team_id"] = team.ID
	}

	var tags []models.Tag
	shouldUpdateTags := false
	rawTagIDs, hasTagIDs := req["tagIds"]

	if hasTagIDs {
		shouldUpdateTags = true
		tagIDs, err := parseUUIDSliceJSON(rawTagIDs)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		tags, err = repo.GetTagsByWorkspaceIDAndIDs(c.Request.Context(), issue.WorkspaceID, tagIDs)
		if err != nil || len(tags) != len(tagIDs) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
	}

	updatedIssue, err := repo.UpdateIssue(c.Request.Context(), issueID, updates)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	if shouldUpdateTags {
		updatedIssue, err = repo.UpdateIssueTags(c.Request.Context(), issueID, tags)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
	}

	c.JSON(http.StatusOK, updatedIssue)
}

func DeleteIssue(c *gin.Context) {
	issueID, err := uuid.Parse(c.Param("issueId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	workspace, err := helpers.ValidateWorkspaceExistence(c)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	issue, err := repo.GetIssueByID(c.Request.Context(), issueID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	if issue.WorkspaceID != workspace.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	if err := repo.DeleteIssue(c.Request.Context(), issue); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.Status(http.StatusNoContent)
}

func parseOptionalIssueUUID(value *string) (*uuid.UUID, error) {
	if value == nil {
		return nil, nil
	}

	id, err := uuid.Parse(*value)
	if err != nil {
		return nil, err
	}

	return &id, nil
}

func parseRequiredStringJSON(raw json.RawMessage) (string, error) {
	if isJSONNull(raw) {
		return "", errors.New("field cannot be null")
	}

	var value string
	if err := json.Unmarshal(raw, &value); err != nil {
		return "", err
	}

	return value, nil
}

func parseRequiredUUIDJSON(raw json.RawMessage) (uuid.UUID, error) {
	value, err := parseRequiredStringJSON(raw)
	if err != nil {
		return uuid.Nil, err
	}

	id, err := uuid.Parse(value)
	if err != nil {
		return uuid.Nil, err
	}

	return id, nil
}

func parseOptionalUUIDJSON(raw json.RawMessage) (*uuid.UUID, error) {
	if isJSONNull(raw) {
		return nil, nil
	}

	id, err := parseRequiredUUIDJSON(raw)
	if err != nil {
		return nil, err
	}

	return &id, nil
}

func parseOptionalDateJSON(raw json.RawMessage) (any, error) {
	if isJSONNull(raw) {
		return nil, nil
	}

	value, err := parseRequiredStringJSON(raw)
	if err != nil {
		return nil, err
	}

	return helpers.ParseOptionalDate(&value)
}

func parseUUIDSliceJSON(raw json.RawMessage) ([]uuid.UUID, error) {
	if isJSONNull(raw) {
		return []uuid.UUID{}, nil
	}

	var values []string
	if err := json.Unmarshal(raw, &values); err != nil {
		return []uuid.UUID{}, err
	}

	ids := make([]uuid.UUID, 0, len(values))
	for _, value := range values {
		id, err := uuid.Parse(value)
		if err != nil {
			return []uuid.UUID{}, err
		}
		ids = append(ids, id)
	}

	return ids, nil
}

func isJSONNull(raw json.RawMessage) bool {
	return strings.EqualFold(strings.TrimSpace(string(raw)), "null")
}
