package handler

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
	"github.com/jjalbuenacabuyao/velocity/internal/utils"
	"gorm.io/gorm"
)

type IssueHandler struct {
	activityRepo        *repository.ActivityRepo
	issueRepo           *repository.IssueRepo
	issueSubscriberRepo *repository.IssueSubscriberRepo
	tagRepo             *repository.TagRepo
	userRepo            *repository.UserRepo
	validator           *helpers.Validator
	permissions         *helpers.Permissions
	publisher           *helpers.IssuePublisher
	notifier            *helpers.Notifier
	supabase            *utils.SupabaseClient
	checks              requestChecks
}

func NewIssueHandler(
	activityRepo *repository.ActivityRepo,
	issueRepo *repository.IssueRepo,
	issueSubscriberRepo *repository.IssueSubscriberRepo,
	tagRepo *repository.TagRepo,
	userRepo *repository.UserRepo,
	validator *helpers.Validator,
	permissions *helpers.Permissions,
	publisher *helpers.IssuePublisher,
	notifier *helpers.Notifier,
	supabase *utils.SupabaseClient,
) *IssueHandler {
	return &IssueHandler{
		activityRepo:        activityRepo,
		issueRepo:           issueRepo,
		issueSubscriberRepo: issueSubscriberRepo,
		tagRepo:             tagRepo,
		userRepo:            userRepo,
		validator:           validator,
		permissions:         permissions,
		publisher:           publisher,
		notifier:            notifier,
		supabase:            supabase,
		checks:              requestChecks{userRepo: userRepo, permissions: permissions},
	}
}

// Register adds the issue routes to the workspace group.
func (h *IssueHandler) Register(r gin.IRouter) {
	r.GET("/issues", h.SearchWorkspaceIssues)
	r.POST("/issues", h.CreateIssue)
	r.GET("/projects/:projectId/issues", h.GetIssuesByProjectID)

	g := r.Group("/issues/:issueId")
	g.GET("", h.GetIssueByID)
	g.GET("/sub-issues", h.GetSubIssues)
	g.PATCH("", h.UpdateIssue)
	g.DELETE("", h.DeleteIssue)
}

// RegisterTeam adds the team-scoped issue route. r must be gated by TeamMember.
func (h *IssueHandler) RegisterTeam(r gin.IRouter) {
	r.GET("/issues", h.GetIssuesByTeamID)
}

func (h *IssueHandler) GetIssueByID(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	i, err := h.validator.ValidateIssueInWorkspace(c.Request.Context(), c.Param("issueId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	access, err := h.permissions.ResolveTeamAccess(c.Request.Context(), w.ID, i.TeamID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	if !access.CanViewIssue(i, currentUser.ID) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	i, err = h.issueRepo.GetIssueByIDWithPreload(
		c.Request.Context(),
		i.ID,
		repository.IssueDetailTags,
		repository.IssueDetailParentIssue,
		repository.IssueDetailSubIssues,
		repository.IssueDetailBlockedBy,
		repository.IssueDetailBlocking,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, i)
}

func (h *IssueHandler) GetIssuesByTeamID(c *gin.Context) {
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

	visibility, ok := h.checks.loadIssueVisibility(c, w.ID)
	if !ok {
		return
	}
	condition, args, _ := visibility.Predicate()

	i, err := h.issueRepo.GetIssuesByTeamID(c.Request.Context(), t.ID, condition, args)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, i)
}

func (h *IssueHandler) GetIssuesByProjectID(c *gin.Context) {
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

	visibility, ok := h.checks.loadIssueVisibility(c, w.ID)
	if !ok {
		return
	}
	condition, args, _ := visibility.Predicate()

	i, err := h.issueRepo.GetIssuesByProjectID(c.Request.Context(), p.ID, condition, args)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, i)
}


func (h *IssueHandler) GetSubIssues(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	i, err := h.validator.ValidateIssueInWorkspace(c.Request.Context(), c.Param("issueId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	s, err := h.issueRepo.GetSubIssues(c.Request.Context(), i.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	visibility, ok := h.checks.loadIssueVisibility(c, w.ID)
	if !ok {
		return
	}

	c.JSON(http.StatusOK, visibility.Filter(s))
}

func (h *IssueHandler) SearchWorkspaceIssues(c *gin.Context) {
	workspace, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issues, err := h.issueRepo.SearchWorkspaceIssues(c.Request.Context(), workspace.ID, c.Query("search"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	visibility, ok := h.checks.loadIssueVisibility(c, workspace.ID)
	if !ok {
		return
	}

	c.JSON(http.StatusOK, visibility.Filter(issues))
}

func (h *IssueHandler) CreateIssue(c *gin.Context) {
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

	status, err := h.validator.ValidateStatusInWorkspace(c.Request.Context(), req.StatusID, workspace.ID)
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
	var assignee *domain.User
	if req.AssigneeID != nil {
		u, err := h.validator.ValidateWorkspaceMembership(c.Request.Context(), workspace.ID, *req.AssigneeID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		assigneeID = &u.ID
		assignee = &u
	}

	var priorityLevelID *uuid.UUID
	if req.PriorityLevelID != nil {
		pl, err := h.validator.ValidatePriorityLevelInWorkspace(c.Request.Context(), *req.PriorityLevelID, workspace.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		priorityLevelID = &pl.ID
	}

	var projectID *uuid.UUID
	if req.ProjectID != nil {
		p, err := h.validator.ValidateProjectInWorkspace(c.Request.Context(), *req.ProjectID, workspace.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		projectID = &p.ID
	}

	var parentIssueID *uuid.UUID
	if req.ParentIssueID != nil {
		parentIssue, err := h.validator.ValidateIssueInWorkspace(c.Request.Context(), *req.ParentIssueID, workspace.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		parentIssueID = &parentIssue.ID
	}

	var sprintID *uuid.UUID
	if req.SprintID != nil && *req.SprintID != "" {
		s, err := h.validator.ValidateSprintInWorkspace(c.Request.Context(), *req.SprintID, workspace.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		sprintID = &s.ID
	}

	team, err := h.validator.ValidateTeamInWorkspace(c.Request.Context(), req.TeamID, workspace.ID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	// Workspace membership alone is not enough to file against a team.
	if err := h.permissions.ValidateTeamMembership(c.Request.Context(), team.ID, currentUser.ID, workspace.ID); err != nil {
		if errors.Is(err, helpers.ErrNotATeamMember) {
			c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issueModel := domain.Issue{
		Title:           req.Title,
		Description:     utils.SanitizeRichText(req.Description),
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

	issue, updatedAncestors, err := h.issueRepo.CreateIssue(c.Request.Context(), issueModel, team.TeamCode)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	h.publisher.PublishIssues(c.Request.Context(), workspace.ID, "issue:created", issue)
	h.publisher.PublishIssues(c.Request.Context(), workspace.ID, "issue:updated", updatedAncestors...)

	c.JSON(http.StatusCreated, issue)

	// The response carries none of this, and the client picks up the feed from
	// the realtime event rather than the reply, so it need not block the caller.
	utils.Go(c.Request.Context(), "issue.create.side-effects", func(ctx context.Context) {
		createdActivity := domain.Activity{
			Message:       "created this issue",
			ActivityField: domain.ActivityFieldCreated,
			IssueID:       issue.ID,
		}
		createdActivity.CreatedByID = currentUser.ID

		if _, err := h.activityRepo.CreateActivities(ctx, []domain.Activity{createdActivity}); err != nil {
			slog.Error("failed to create issue activity", "issueID", issue.ID, "err", err)
		} else {
			h.publisher.PublishIssueFeedUpdated(ctx, issue)
		}

		if assigneeID != nil {
			if err := h.issueSubscriberRepo.SubscribeToIssue(ctx, issue.ID, *assigneeID, currentUser.ID); err != nil {
				slog.Error("failed to subscribe assignee to issue", "assigneeID", *assigneeID, "issueID", issue.ID, "err", err)
			}
		}
		if assignee != nil {
			h.notifier.NotifyAssignee(ctx, issue, currentUser, *assignee)
		}
	})
}

func (h *IssueHandler) UpdateIssue(c *gin.Context) {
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

	issue, err := h.issueRepo.GetIssueByIDWithPreload(c.Request.Context(), issueID, repository.IssueDetailTags, repository.IssueDetailBlockedBy, repository.IssueDetailBlocking)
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

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	access, err := h.permissions.ResolveTeamAccess(c.Request.Context(), workspace.ID, issue.TeamID, currentUser.ID)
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
		title, err := helpers.ParseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["title"] = title
		activityCtx.TitlePresent = true
		activityCtx.NewTitle = title
	}

	if raw, ok := req["description"]; ok {
		description, err := helpers.ParseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		sanitizedDescription := utils.SanitizeRichText(description)
		updates["description"] = sanitizedDescription
		activityCtx.DescriptionPresent = true
		activityCtx.NewDescription = sanitizedDescription
	}

	if raw, ok := req["order"]; ok {
		order, err := helpers.ParseRequiredStringJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["order"] = order
	}

	if raw, ok := req["startDate"]; ok {
		startDate, err := helpers.ParseOptionalDateJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["start_date"] = startDate
		activityCtx.StartDatePresent = true
		activityCtx.NewStartDate, _ = startDate.(*time.Time)
	}

	if raw, ok := req["dueDate"]; ok {
		dueDate, err := helpers.ParseOptionalDateJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["due_date"] = dueDate
		activityCtx.DueDatePresent = true
		activityCtx.NewDueDate, _ = dueDate.(*time.Time)
	}

	if raw, ok := req["assigneeId"]; ok {
		assigneeID, err := helpers.ParseOptionalUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		activityCtx.AssigneePresent = true
		if assigneeID != nil {
			u, err := h.validator.ValidateWorkspaceMembership(c.Request.Context(), issue.WorkspaceID, assigneeID.String())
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
		priorityLevelID, err := helpers.ParseOptionalUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		activityCtx.PriorityLevelPresent = true
		if priorityLevelID != nil {
			pl, err := h.validator.ValidatePriorityLevelExist(c.Request.Context(), priorityLevelID.String())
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
		projectID, err := helpers.ParseOptionalUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		activityCtx.ProjectPresent = true
		if projectID != nil {
			p, err := h.validator.ValidateProjectExist(c.Request.Context(), projectID.String())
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
		sprintID, err := helpers.ParseOptionalUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		activityCtx.SprintPresent = true
		if sprintID != nil {
			s, err := h.validator.ValidateSprintExist(c.Request.Context(), sprintID.String())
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
		storyPoints, err := helpers.ParseOptionalIntJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["story_points"] = storyPoints
	}

	if raw, ok := req["donePercentage"]; ok {
		donePercentage, err := helpers.ParseDonePercentageJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["done_percentage"] = donePercentage
	}

	if raw, ok := req["statusId"]; ok {
		statusID, err := helpers.ParseRequiredUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		status, err := h.validator.ValidateStatusExist(c.Request.Context(), statusID.String())
		if err != nil || status.WorkspaceID != issue.WorkspaceID {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}
		updates["status_id"] = status.ID
		activityCtx.StatusPresent = true
		activityCtx.NewStatus = status
	}

	if raw, ok := req["teamId"]; ok {
		teamID, err := helpers.ParseRequiredUUIDJSON(raw)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		team, err := h.validator.ValidateTeamExist(c.Request.Context(), teamID.String())
		if err != nil || team.WorkspaceID != issue.WorkspaceID {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		// Moving an issue takes it off one team and puts it on another, so the
		// caller must belong to both sides.
		for _, id := range []uuid.UUID{issue.TeamID, team.ID} {
			if err := h.permissions.ValidateTeamMembership(c.Request.Context(), id, currentUser.ID, workspace.ID); err != nil {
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

	var tags []domain.Tag
	shouldUpdateTags := false
	rawTagIDs, hasTagIDs := req["tagIds"]

	if hasTagIDs {
		shouldUpdateTags = true
		tagIDs, err := helpers.ParseUUIDSliceJSON(rawTagIDs)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		tags, err = h.tagRepo.GetTagsByWorkspaceIDAndIDs(c.Request.Context(), issue.WorkspaceID, tagIDs)
		if err != nil || len(tags) != len(tagIDs) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		activityCtx.AddedTags, activityCtx.RemovedTags = diffTags(issue.Tags, tags)
	}

	activities := helpers.BuildIssueActivities(issue, activityCtx, currentUser.ID)

	updatedIssue, updatedAncestors, err := h.issueRepo.UpdateIssue(c.Request.Context(), issueID, updates)
	if err != nil {
		if errors.Is(err, repository.ErrIssueHasSubIssues) {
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
		updatedIssue, err = h.issueRepo.UpdateIssueTags(c.Request.Context(), issueID, tags)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
	}

	h.publisher.PublishIssueUpdated(c.Request.Context(), workspace.ID, issue, updatedIssue)
	h.publisher.PublishIssues(c.Request.Context(), workspace.ID, "issue:updated", updatedAncestors...)

	c.JSON(http.StatusOK, updatedIssue)

	// Activities were built from the pre-update snapshot above, so everything
	// captured here is settled — nothing mutates it after the response.
	utils.Go(c.Request.Context(), "issue.update.side-effects", func(ctx context.Context) {
		activitiesCreated := false
		if _, err := h.activityRepo.CreateActivities(ctx, activities); err != nil {
			slog.Error("failed to create issue activities", "issueID", issueID, "err", err)
		} else if len(activities) > 0 {
			activitiesCreated = true
		}

		if activityCtx.AssigneePresent && activityCtx.NewAssigneeID != nil {
			if err := h.issueSubscriberRepo.SubscribeToIssue(ctx, issueID, *activityCtx.NewAssigneeID, currentUser.ID); err != nil {
				slog.Error("failed to subscribe assignee to issue", "assigneeID", *activityCtx.NewAssigneeID, "issueID", issueID, "err", err)
			}
		}

		assigneeChanged := false
		messages := make([]string, 0, len(activities))
		for _, activity := range activities {
			if activity.ActivityField == domain.ActivityFieldAssignee {
				assigneeChanged = true
				continue
			}
			messages = append(messages, activity.Message)
		}

		h.notifier.NotifySubscribersMulti(ctx, updatedIssue, currentUser, domain.NotificationTypeActivity, messages)
		if assigneeChanged && activityCtx.NewAssignee != nil {
			h.notifier.NotifyAssignee(ctx, updatedIssue, currentUser, *activityCtx.NewAssignee)
		}
		if activitiesCreated {
			h.publisher.PublishIssueFeedUpdated(ctx, updatedIssue)
		}
	})
}

func diffTags(oldTags, newTags []domain.Tag) (added []domain.Tag, removed []domain.Tag) {
	oldByID := make(map[uuid.UUID]domain.Tag, len(oldTags))
	for _, t := range oldTags {
		oldByID[t.ID] = t
	}

	newByID := make(map[uuid.UUID]domain.Tag, len(newTags))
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

func (h *IssueHandler) DeleteIssue(c *gin.Context) {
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

	issue, err := h.issueRepo.GetIssueByID(c.Request.Context(), issueID)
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

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	access, err := h.permissions.ResolveTeamAccess(c.Request.Context(), workspace.ID, issue.TeamID, currentUser.ID)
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

	updatedAncestors, attachmentPaths, err := h.issueRepo.DeleteIssue(c.Request.Context(), issue)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	h.publisher.PublishIssueDeleted(c.Request.Context(), workspace.ID, issue)
	h.publisher.PublishIssues(c.Request.Context(), workspace.ID, "issue:updated", updatedAncestors...)

	c.Status(http.StatusNoContent)

	utils.Go(c.Request.Context(), "issue.delete.storage-cleanup", func(ctx context.Context) {
		if err := h.supabase.RemoveSupabaseObjects(ctx, helpers.IssueAttachmentBucket, attachmentPaths); err != nil {
			slog.Error("failed to remove issue attachment objects", "issueId", issue.ID, "error", err)
		}
	})
}
