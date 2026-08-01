package api

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	"github.com/jjalbuenacabuyao/velocity/models"
	"github.com/jjalbuenacabuyao/velocity/realtime"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
	"gorm.io/gorm"
)

func GetBlockedByIssues(c *gin.Context) {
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

	if ok := requireIssueView(c, w.ID, i); !ok {
		return
	}

	blockers, err := repo.GetBlockedByIssues(c.Request.Context(), i.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, blockers)
}

func GetBlockingIssues(c *gin.Context) {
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

	if ok := requireIssueView(c, w.ID, i); !ok {
		return
	}

	blocking, err := repo.GetBlockingIssues(c.Request.Context(), i.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, blocking)
}

func UpdateIssueDependencies(c *gin.Context) {
	type UpdateIssueDependencyRequest struct {
		BlockedByIssueIds *[]string `json:"blockedByIssueIds" binding:"omitempty"`
		BlockingIssueIds  *[]string `json:"blockingIssueIds" binding:"omitempty"`
	}

	var req UpdateIssueDependencyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	workspace, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issueID, err := uuid.Parse(c.Param("issueId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	// Preload both relations so the deadlock guard sees the current opposite
	// side and so activity diffing has the previous link sets.
	i, err := repo.GetIssueByIDWithPreload(c.Request.Context(), issueID, repo.IssueDetailBlockedBy, repo.IssueDetailBlocking)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	if i.WorkspaceID != workspace.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	access, err := helpers.ResolveTeamAccess(c.Request.Context(), workspace.ID, i.TeamID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	// Reporters may never touch dependencies, even on issues they created.
	if !access.CanEditIssueDependencies() {
		if !access.IsMember {
			c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
			return
		}
		c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
		return
	}

	oldBlockedBy := i.BlockedByIssueIDs
	oldBlocking := i.BlockingIssueIDs

	var activities []models.Activity

	if req.BlockedByIssueIds != nil {
		blockers, err := resolveIssueLinks(c, i, *req.BlockedByIssueIds, oldBlocking)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		if _, err := repo.UpdateIssueBlockedBy(c.Request.Context(), i.ID, blockers); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}

		acts, err := buildDependencyActivities(c.Request.Context(), i, oldBlockedBy, issueIDs(blockers), "blocker", currentUser.ID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
		activities = append(activities, acts...)
	}

	if req.BlockingIssueIds != nil {
		blocking, err := resolveIssueLinks(c, i, *req.BlockingIssueIds, oldBlockedBy)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		if _, err := repo.UpdateIssueBlocking(c.Request.Context(), i.ID, blocking); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}

		acts, err := buildDependencyActivities(c.Request.Context(), i, oldBlocking, issueIDs(blocking), "blocking", currentUser.ID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
		activities = append(activities, acts...)
	}

	// Re-fetch with preload so the response carries the updated dependency ids.
	updated, err := repo.GetIssueByIDWithPreload(c.Request.Context(), issueID, repo.IssueDetailBlockedBy, repo.IssueDetailBlocking)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	realtime.DefaultHub.PublishToWorkspace(workspace.ID, "issue:updated", updated)

	c.JSON(http.StatusOK, updated)

	if len(activities) > 0 {
		utils.Go(c.Request.Context(), "issue.dependencies.side-effects", func(ctx context.Context) {
			activitiesCreated := false
			if _, err := repo.CreateActivities(ctx, activities); err != nil {
				slog.Error("failed to create dependency activities", "issueID", issueID, "err", err)
			} else {
				activitiesCreated = true
			}

			messages := make([]string, 0, len(activities))
			for _, activity := range activities {
				messages = append(messages, activity.Message)
			}
			helpers.NotifySubscribersMulti(ctx, i, currentUser, models.NotificationTypeActivity, messages)

			if activitiesCreated {
				realtime.DefaultHub.PublishToWorkspace(workspace.ID, "issue:feed-updated", gin.H{"issueId": issueID})
			}
		})
	}
}

// resolveIssueLinks parses a `[...issueIds]` blocker payload, validates every id
// (no self-reference, none already in the opposite relation to avoid a direct
// deadlock, all real issues in the same workspace), and returns the matching
// issues. An empty id list is valid and clears the relation. On failure it
// returns an error so the caller can respond with 400.
func resolveIssueLinks(c *gin.Context, issue models.Issue, ids []string, opposite []uuid.UUID) ([]models.Issue, error) {
	i, err := helpers.ValidateIssuesExist(c.Request.Context(), ids)
	if err != nil {
		return nil, err
	}
	uuids := make(uuid.UUIDs, 0, len(i))
	for _, issue := range i {
		uuids = append(uuids, issue.ID)
	}

	oppositeSet := make(map[uuid.UUID]bool, len(opposite))
	for _, id := range opposite {
		oppositeSet[id] = true
	}

	unique := make(map[uuid.UUID]bool, len(uuids))
	for _, id := range uuids {
		if id == issue.ID || oppositeSet[id] {
			return nil, errors.New("invalid issue link")
		}
		unique[id] = true
	}

	issues, err := repo.GetIssuesByWorkspaceIDAndIDs(c.Request.Context(), issue.WorkspaceID, uuids)
	if err != nil || len(issues) != len(unique) {
		return nil, errors.New("invalid issue link")
	}

	return issues, nil
}

// issueIDs extracts the ids of a slice of issues.
func issueIDs(issues []models.Issue) []uuid.UUID {
	ids := make([]uuid.UUID, len(issues))
	for idx, issue := range issues {
		ids[idx] = issue.ID
	}
	return ids
}

// buildDependencyActivities diffs the previous and next link id sets for one
// direction (noun: "blocker" or "blocking") and returns one activity per added
// or removed link, e.g. "added blocker ENG-131" / "removed blocking ENG-159".
func buildDependencyActivities(ctx context.Context, issue models.Issue, oldIDs, newIDs []uuid.UUID, noun string, createdByID uuid.UUID) ([]models.Activity, error) {
	oldSet := make(map[uuid.UUID]bool, len(oldIDs))
	for _, id := range oldIDs {
		oldSet[id] = true
	}
	newSet := make(map[uuid.UUID]bool, len(newIDs))
	for _, id := range newIDs {
		newSet[id] = true
	}

	var added, removed []uuid.UUID
	for _, id := range newIDs {
		if !oldSet[id] {
			added = append(added, id)
		}
	}
	for _, id := range oldIDs {
		if !newSet[id] {
			removed = append(removed, id)
		}
	}

	if len(added) == 0 && len(removed) == 0 {
		return nil, nil
	}

	changed := make([]uuid.UUID, 0, len(added)+len(removed))
	changed = append(changed, added...)
	changed = append(changed, removed...)

	issues, err := repo.GetIssuesByWorkspaceIDAndIDs(ctx, issue.WorkspaceID, changed)
	if err != nil {
		return nil, err
	}
	keyByID := make(map[uuid.UUID]string, len(issues))
	for _, is := range issues {
		keyByID[is.ID] = is.IssueKey
	}

	var activities []models.Activity
	add := func(verb string, id uuid.UUID) {
		a := models.Activity{
			Message:       fmt.Sprintf("%s %s %s", verb, noun, keyByID[id]),
			ActivityField: models.ActivityFieldDependency,
			IssueID:       issue.ID,
		}
		a.CreatedByID = createdByID
		activities = append(activities, a)
	}

	for _, id := range added {
		add("added", id)
	}
	for _, id := range removed {
		add("removed", id)
	}

	return activities, nil
}
