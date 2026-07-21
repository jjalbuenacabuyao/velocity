package api

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	"github.com/jjalbuenacabuyao/velocity/realtime"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
	"gorm.io/gorm"
)

func GetIssueByID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	i, err := helpers.ValidateIssueInWorkspace(c.Request.Context(), c.Param("issueId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	access, err := helpers.ResolveTeamAccess(c.Request.Context(), w.ID, i.TeamID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	if !access.CanViewIssue(i, currentUser.ID) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	i, err = repo.GetIssueByIDWithPreload(
		c.Request.Context(),
		i.ID,
		repo.IssueDetailTags,
		repo.IssueDetailParentIssue,
		repo.IssueDetailSubIssues,
		repo.IssueDetailBlockedBy,
		repo.IssueDetailBlocking,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, i)
}

func GetIssuesByTeamID(c *gin.Context) {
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

	i, err := repo.GetIssuesByTeamID(c.Request.Context(), t.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	visibility, ok := loadIssueVisibility(c, w.ID)
	if !ok {
		return
	}

	c.JSON(http.StatusOK, visibility.Filter(i))
}

// loadIssueVisibility resolves the current user's issue-read reach in a
// workspace, writing an error response and returning ok=false on failure.
func loadIssueVisibility(c *gin.Context, workspaceID uuid.UUID) (helpers.IssueVisibility, bool) {
	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return helpers.IssueVisibility{}, false
	}

	visibility, err := helpers.LoadIssueVisibility(c.Request.Context(), workspaceID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return helpers.IssueVisibility{}, false
	}

	return visibility, true
}

func GetIssuesByProjectID(c *gin.Context) {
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

	i, err := repo.GetIssuesByProjectID(c.Request.Context(), p.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	visibility, ok := loadIssueVisibility(c, w.ID)
	if !ok {
		return
	}

	c.JSON(http.StatusOK, visibility.Filter(i))
}

func GetMyIssues(c *gin.Context) {
	wID, ok := parseWorkspaceQuery(c)
	if !ok {
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	i, err := repo.GetIssuesByAssigneeAndWorkspaceID(c.Request.Context(), wID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	visibility, err := helpers.LoadIssueVisibility(c.Request.Context(), wID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, visibility.Filter(i))
}

func GetSubIssues(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	i, err := helpers.ValidateIssueInWorkspace(c.Request.Context(), c.Param("issueId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	s, err := repo.GetSubIssues(c.Request.Context(), i.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	visibility, ok := loadIssueVisibility(c, w.ID)
	if !ok {
		return
	}

	c.JSON(http.StatusOK, visibility.Filter(s))
}

func SearchWorkspaceIssues(c *gin.Context) {
	workspace, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issues, err := repo.SearchWorkspaceIssues(c.Request.Context(), workspace.ID, c.Query("search"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	visibility, ok := loadIssueVisibility(c, workspace.ID)
	if !ok {
		return
	}

	c.JSON(http.StatusOK, visibility.Filter(issues))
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
		TeamID          string  `json:"teamId" binding:"required"`
	}

	var req CreateIssueRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	workspace, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	status, err := helpers.ValidateStatusInWorkspace(c.Request.Context(), req.StatusID, workspace.ID)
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
	var assignee *models.User
	if req.AssigneeID != nil {
		u, err := helpers.ValidateWorkspaceMembership(c.Request.Context(), workspace.ID, *req.AssigneeID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		assigneeID = &u.ID
		assignee = &u
	}

	var priorityLevelID *uuid.UUID
	if req.PriorityLevelID != nil {
		pl, err := helpers.ValidatePriorityLevelInWorkspace(c.Request.Context(), *req.PriorityLevelID, workspace.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		priorityLevelID = &pl.ID
	}

	var projectID *uuid.UUID
	if req.ProjectID != nil {
		p, err := helpers.ValidateProjectInWorkspace(c.Request.Context(), *req.ProjectID, workspace.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		projectID = &p.ID
	}

	var parentIssueID *uuid.UUID
	if req.ParentIssueID != nil {
		parentIssue, err := helpers.ValidateIssueInWorkspace(c.Request.Context(), *req.ParentIssueID, workspace.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		parentIssueID = &parentIssue.ID
	}

	var sprintID *uuid.UUID
	if req.SprintID != nil && *req.SprintID != "" {
		s, err := helpers.ValidateSprintInWorkspace(c.Request.Context(), *req.SprintID, workspace.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		sprintID = &s.ID
	}

	team, err := helpers.ValidateTeamInWorkspace(c.Request.Context(), req.TeamID, workspace.ID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	// Workspace membership alone is not enough to file against a team.
	if err := helpers.ValidateTeamMembership(c.Request.Context(), team.ID, currentUser.ID, workspace.ID); err != nil {
		if errors.Is(err, helpers.ErrNotATeamMember) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issueKey, err := repo.GenerateNextIssueKey(c.Request.Context(), workspace.ID, team.TeamCode)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issueModel := models.Issue{
		Title:           req.Title,
		Description:     utils.Sanitize(req.Description),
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

	issue, updatedAncestors, err := repo.CreateIssue(c.Request.Context(), issueModel)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	createdActivity := models.Activity{
		Message:       "created this issue",
		ActivityField: models.ActivityFieldCreated,
		IssueID:       issue.ID,
	}
	createdActivity.CreatedByID = currentUser.ID

	if _, err := repo.CreateActivities(c.Request.Context(), []models.Activity{createdActivity}); err != nil {
		slog.Error("failed to create issue activity", "issueID", issue.ID, "err", err)
	} else {
		realtime.DefaultHub.PublishToWorkspace(workspace.ID, "issue:feed-updated", gin.H{"issueId": issue.ID})
	}

	if assigneeID != nil {
		if err := repo.SubscribeToIssue(c.Request.Context(), issue.ID, *assigneeID, currentUser.ID); err != nil {
			slog.Error("failed to subscribe assignee to issue", "assigneeID", *assigneeID, "issueID", issue.ID, "err", err)
		}
	}
	if assignee != nil {
		helpers.NotifyAssignee(c.Request.Context(), issue, currentUser, *assignee)
	}

	realtime.DefaultHub.PublishToWorkspace(workspace.ID, "issue:created", issue)
	publishUpdatedIssues(workspace.ID, updatedAncestors)

	c.JSON(http.StatusCreated, issue)
}

func UpdateIssue(c *gin.Context) {
	issueID, err := uuid.Parse(c.Param("issueId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	workspace, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issue, err := repo.GetIssueByIDWithPreload(c.Request.Context(), issueID, repo.IssueDetailTags, repo.IssueDetailBlockedBy, repo.IssueDetailBlocking)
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

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	access, err := helpers.ResolveTeamAccess(c.Request.Context(), workspace.ID, issue.TeamID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if !access.CanEditIssue(issue, currentUser.ID) {
		// Non-members must not learn the issue exists; others get a clear 403.
		if !access.IsMember {
			c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
			return
		}
		c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
		return
	}

	var req map[string]json.RawMessage
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	updates := map[string]any{}
	activityCtx := helpers.IssueActivityContext{}

	if raw, ok := req["title"]; ok {
		title, err := parseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["title"] = title
		activityCtx.TitlePresent = true
		activityCtx.NewTitle = title
	}

	if raw, ok := req["description"]; ok {
		description, err := parseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		sanitizedDescription := utils.Sanitize(description)
		updates["description"] = sanitizedDescription
		activityCtx.DescriptionPresent = true
		activityCtx.NewDescription = sanitizedDescription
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
		activityCtx.StartDatePresent = true
		activityCtx.NewStartDate, _ = startDate.(*time.Time)
	}

	if raw, ok := req["dueDate"]; ok {
		dueDate, err := parseOptionalDateJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["due_date"] = dueDate
		activityCtx.DueDatePresent = true
		activityCtx.NewDueDate, _ = dueDate.(*time.Time)
	}

	if raw, ok := req["assigneeId"]; ok {
		assigneeID, err := parseOptionalUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		activityCtx.AssigneePresent = true
		if assigneeID != nil {
			u, err := helpers.ValidateWorkspaceMembership(c.Request.Context(), issue.WorkspaceID, assigneeID.String())
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
				return
			}
			assigneeID = &u.ID
			activityCtx.NewAssignee = &u
		}
		updates["assignee_id"] = assigneeID
		activityCtx.NewAssigneeID = assigneeID
	}

	if raw, ok := req["priorityLevelId"]; ok {
		priorityLevelID, err := parseOptionalUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		activityCtx.PriorityLevelPresent = true
		if priorityLevelID != nil {
			pl, err := helpers.ValidatePriorityLevelExist(c.Request.Context(), priorityLevelID.String())
			if err != nil || pl.WorkspaceID != issue.WorkspaceID {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
				return
			}
			priorityLevelID = &pl.ID
			activityCtx.NewPriorityLevel = &pl
		}
		updates["priority_level_id"] = priorityLevelID
		activityCtx.NewPriorityLevelID = priorityLevelID
	}

	if raw, ok := req["projectId"]; ok {
		projectID, err := parseOptionalUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		activityCtx.ProjectPresent = true
		if projectID != nil {
			p, err := helpers.ValidateProjectExist(c.Request.Context(), projectID.String())
			if err != nil || p.WorkspaceID != issue.WorkspaceID {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
				return
			}
			projectID = &p.ID
			activityCtx.NewProject = &p
		}
		updates["project_id"] = projectID
		activityCtx.NewProjectID = projectID
	}

	if raw, ok := req["sprintId"]; ok {
		sprintID, err := parseOptionalUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		activityCtx.SprintPresent = true
		if sprintID != nil {
			s, err := helpers.ValidateSprintExist(c.Request.Context(), sprintID.String())
			if err != nil || s.WorkspaceID != issue.WorkspaceID {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
				return
			}
			sprintID = &s.ID
			activityCtx.NewSprint = &s
		}
		updates["sprint_id"] = sprintID
		activityCtx.NewSprintID = sprintID
	}

	if raw, ok := req["storyPoints"]; ok {
		storyPoints, err := parseOptionalIntJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["story_points"] = storyPoints
	}

	if raw, ok := req["donePercentage"]; ok {
		donePercentage, err := parseDonePercentageJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["done_percentage"] = donePercentage
	}

	if raw, ok := req["statusId"]; ok {
		statusID, err := parseRequiredUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		status, err := helpers.ValidateStatusExist(c.Request.Context(), statusID.String())
		if err != nil || status.WorkspaceID != issue.WorkspaceID {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["status_id"] = status.ID
		activityCtx.StatusPresent = true
		activityCtx.NewStatus = status
	}

	if raw, ok := req["teamId"]; ok {
		teamID, err := parseRequiredUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		team, err := helpers.ValidateTeamExist(c.Request.Context(), teamID.String())
		if err != nil || team.WorkspaceID != issue.WorkspaceID {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		// Moving an issue takes it off one team and puts it on another, so the
		// caller must belong to both sides.
		for _, id := range []uuid.UUID{issue.TeamID, team.ID} {
			if err := helpers.ValidateTeamMembership(c.Request.Context(), id, currentUser.ID, workspace.ID); err != nil {
				if errors.Is(err, helpers.ErrNotATeamMember) {
					c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
					return
				}

				c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
				return
			}
		}

		updates["team_id"] = team.ID
		activityCtx.TeamPresent = true
		activityCtx.NewTeam = team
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

		activityCtx.AddedTags, activityCtx.RemovedTags = diffTags(issue.Tags, tags)
	}

	activities := helpers.BuildIssueActivities(issue, activityCtx, currentUser.ID)

	updatedIssue, updatedAncestors, err := repo.UpdateIssue(c.Request.Context(), issueID, updates)
	if err != nil {
		if errors.Is(err, repo.ErrIssueHasSubIssues) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Done percentage is calculated from sub-issues"})
			return
		}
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

	activitiesCreated := false
	if _, err := repo.CreateActivities(c.Request.Context(), activities); err != nil {
		slog.Error("failed to create issue activities", "issueID", issueID, "err", err)
	} else if len(activities) > 0 {
		activitiesCreated = true
	}

	if activityCtx.AssigneePresent && activityCtx.NewAssigneeID != nil {
		if err := repo.SubscribeToIssue(c.Request.Context(), issueID, *activityCtx.NewAssigneeID, currentUser.ID); err != nil {
			slog.Error("failed to subscribe assignee to issue", "assigneeID", *activityCtx.NewAssigneeID, "issueID", issueID, "err", err)
		}
	}

	assigneeChanged := false
	for _, activity := range activities {
		if activity.ActivityField == models.ActivityFieldAssignee {
			assigneeChanged = true
			continue
		}
		helpers.NotifySubscribers(c.Request.Context(), updatedIssue, currentUser, models.NotificationTypeActivity, activity.Message)
	}
	if assigneeChanged && activityCtx.NewAssignee != nil {
		helpers.NotifyAssignee(c.Request.Context(), updatedIssue, currentUser, *activityCtx.NewAssignee)
	}
	if activitiesCreated {
		realtime.DefaultHub.PublishToWorkspace(workspace.ID, "issue:feed-updated", gin.H{"issueId": issueID})
	}

	realtime.DefaultHub.PublishToWorkspace(workspace.ID, "issue:updated", updatedIssue)
	publishUpdatedIssues(workspace.ID, updatedAncestors)

	c.JSON(http.StatusOK, updatedIssue)
}

func diffTags(oldTags, newTags []models.Tag) (added []models.Tag, removed []models.Tag) {
	oldByID := make(map[uuid.UUID]models.Tag, len(oldTags))
	for _, t := range oldTags {
		oldByID[t.ID] = t
	}

	newByID := make(map[uuid.UUID]models.Tag, len(newTags))
	for _, t := range newTags {
		newByID[t.ID] = t
	}

	for id, t := range newByID {
		if _, ok := oldByID[id]; !ok {
			added = append(added, t)
		}
	}

	for id, t := range oldByID {
		if _, ok := newByID[id]; !ok {
			removed = append(removed, t)
		}
	}

	return added, removed
}

func DeleteIssue(c *gin.Context) {
	issueID, err := uuid.Parse(c.Param("issueId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	workspace, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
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

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	access, err := helpers.ResolveTeamAccess(c.Request.Context(), workspace.ID, issue.TeamID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	if !access.CanEditIssue(issue, currentUser.ID) {
		if !access.IsMember {
			c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
			return
		}
		c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
		return
	}

	updatedAncestors, err := repo.DeleteIssue(c.Request.Context(), issue)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	realtime.DefaultHub.PublishToWorkspace(workspace.ID, "issue:deleted", issue)
	publishUpdatedIssues(workspace.ID, updatedAncestors)

	c.Status(http.StatusNoContent)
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

func parseOptionalIntJSON(raw json.RawMessage) (*int, error) {
	if isJSONNull(raw) {
		return nil, nil
	}

	var value int
	if err := json.Unmarshal(raw, &value); err != nil {
		return nil, err
	}

	return &value, nil
}

func parseRequiredIntJSON(raw json.RawMessage) (int, error) {
	if isJSONNull(raw) {
		return 0, errors.New("field cannot be null")
	}

	var value int
	if err := json.Unmarshal(raw, &value); err != nil {
		return 0, err
	}

	return value, nil
}

func parseDonePercentageJSON(raw json.RawMessage) (int, error) {
	value, err := parseRequiredIntJSON(raw)
	if err != nil {
		return 0, err
	}
	if value < 0 || value > 100 {
		return 0, errors.New("done percentage must be between 0 and 100")
	}

	return value, nil
}

func publishUpdatedIssues(workspaceID uuid.UUID, issues []models.Issue) {
	for _, issue := range issues {
		realtime.DefaultHub.PublishToWorkspace(workspaceID, "issue:updated", issue)
	}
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

func GetIssueSubscription(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issue, err := helpers.ValidateIssueInWorkspace(c.Request.Context(), c.Param("issueId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	subscribed, err := repo.IsIssueSubscribed(c.Request.Context(), issue.ID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"subscribed": subscribed})
}

func SubscribeToIssue(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issue, err := helpers.ValidateIssueInWorkspace(c.Request.Context(), c.Param("issueId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	if err := repo.SubscribeToIssue(c.Request.Context(), issue.ID, currentUser.ID, currentUser.ID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"subscribed": true})
}

func UnsubscribeFromIssue(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issue, err := helpers.ValidateIssueInWorkspace(c.Request.Context(), c.Param("issueId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	if issue.AssigneeID != nil && *issue.AssigneeID == currentUser.ID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Assignees cannot unsubscribe from an issue they are assigned to"})
		return
	}

	if err := repo.UnsubscribeFromIssue(c.Request.Context(), issue.ID, currentUser.ID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"subscribed": false})
}
