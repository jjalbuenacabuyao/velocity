package api

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func parseIssueLimit(c *gin.Context) int {
	n, err := strconv.Atoi(c.Query("limit"))
	if err != nil || n <= 0 {
		return 50
	}
	if n > 100 {
		return 100
	}
	return n
}

func parseIssueCursor(c *gin.Context) (*repo.IssueCursor, bool) {
	cursor, err := repo.DecodeCursor(c.Query("cursor"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid cursor"})
		return nil, false
	}
	return cursor, true
}

func GetTeamIssuesList(c *gin.Context) {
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

	visibility, ok := loadIssueVisibility(c, w.ID)
	if !ok {
		return
	}

	cursor, ok := parseIssueCursor(c)
	if !ok {
		return
	}
	sortField, sortDir := helpers.ParseIssueSort(c)
	condition, args, _ := visibility.Predicate()

	teamID := t.ID
	result, err := repo.ListIssues(c.Request.Context(), repo.IssueListParams{
		Scope: repo.IssueScope{
			WorkspaceID:    w.ID,
			TeamID:         &teamID,
			VisibilitySQL:  condition,
			VisibilityArgs: args,
		},
		Filters:   helpers.ParseIssueFilters(c),
		Search:    c.Query("search"),
		SortField: sortField,
		SortDir:   sortDir,
		Cursor:    cursor,
		Limit:     parseIssueLimit(c),
		Scheduled: c.Query("scheduled") == "true",
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, result)
}

func GetTeamIssuesSummary(c *gin.Context) {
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

	visibility, ok := loadIssueVisibility(c, w.ID)
	if !ok {
		return
	}
	condition, args, _ := visibility.Predicate()

	teamID := t.ID
	summary, err := repo.SummarizeIssues(c.Request.Context(), repo.IssueSummaryParams{
		Scope: repo.IssueScope{
			WorkspaceID:    w.ID,
			TeamID:         &teamID,
			VisibilitySQL:  condition,
			VisibilityArgs: args,
		},
		Filters: helpers.ParseIssueFilters(c),
		Search:  c.Query("search"),
		GroupBy: helpers.ParseIssueGroupBy(c),
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, summary)
}

func GetProjectIssuesList(c *gin.Context) {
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

	visibility, ok := loadIssueVisibility(c, w.ID)
	if !ok {
		return
	}

	cursor, ok := parseIssueCursor(c)
	if !ok {
		return
	}
	sortField, sortDir := helpers.ParseIssueSort(c)
	condition, args, _ := visibility.Predicate()

	projectID := p.ID
	result, err := repo.ListIssues(c.Request.Context(), repo.IssueListParams{
		Scope: repo.IssueScope{
			WorkspaceID:    w.ID,
			ProjectID:      &projectID,
			VisibilitySQL:  condition,
			VisibilityArgs: args,
		},
		Filters:   helpers.ParseIssueFilters(c),
		Search:    c.Query("search"),
		SortField: sortField,
		SortDir:   sortDir,
		Cursor:    cursor,
		Limit:     parseIssueLimit(c),
		Scheduled: c.Query("scheduled") == "true",
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, result)
}

func GetProjectIssuesSummary(c *gin.Context) {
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

	visibility, ok := loadIssueVisibility(c, w.ID)
	if !ok {
		return
	}
	condition, args, _ := visibility.Predicate()

	projectID := p.ID
	summary, err := repo.SummarizeIssues(c.Request.Context(), repo.IssueSummaryParams{
		Scope: repo.IssueScope{
			WorkspaceID:    w.ID,
			ProjectID:      &projectID,
			VisibilitySQL:  condition,
			VisibilityArgs: args,
		},
		Filters: helpers.ParseIssueFilters(c),
		Search:  c.Query("search"),
		GroupBy: helpers.ParseIssueGroupBy(c),
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, summary)
}

func GetMyIssuesList(c *gin.Context) {
	wID, ok := parseWorkspaceQuery(c)
	if !ok {
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	visibility, err := helpers.LoadIssueVisibility(c.Request.Context(), wID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	cursor, ok := parseIssueCursor(c)
	if !ok {
		return
	}
	sortField, sortDir := helpers.ParseIssueSort(c)
	condition, args, _ := visibility.Predicate()

	assigneeID := currentUser.ID
	result, err := repo.ListIssues(c.Request.Context(), repo.IssueListParams{
		Scope: repo.IssueScope{
			WorkspaceID:    wID,
			AssigneeID:     &assigneeID,
			VisibilitySQL:  condition,
			VisibilityArgs: args,
		},
		Filters:   helpers.ParseIssueFilters(c),
		Search:    c.Query("search"),
		SortField: sortField,
		SortDir:   sortDir,
		Cursor:    cursor,
		Limit:     parseIssueLimit(c),
		Scheduled: c.Query("scheduled") == "true",
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, result)
}

func GetMyIssuesSummary(c *gin.Context) {
	wID, ok := parseWorkspaceQuery(c)
	if !ok {
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	visibility, err := helpers.LoadIssueVisibility(c.Request.Context(), wID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	condition, args, _ := visibility.Predicate()

	assigneeID := currentUser.ID
	summary, err := repo.SummarizeIssues(c.Request.Context(), repo.IssueSummaryParams{
		Scope: repo.IssueScope{
			WorkspaceID:    wID,
			AssigneeID:     &assigneeID,
			VisibilitySQL:  condition,
			VisibilityArgs: args,
		},
		Filters: helpers.ParseIssueFilters(c),
		Search:  c.Query("search"),
		GroupBy: helpers.ParseIssueGroupBy(c),
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, summary)
}
