package handler

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
)

type IssueListHandler struct {
	issueRepo   *repository.IssueRepo
	userRepo    *repository.UserRepo
	validator   *helpers.Validator
	permissions *helpers.Permissions
	checks      requestChecks
}

func NewIssueListHandler(
	issueRepo *repository.IssueRepo,
	userRepo *repository.UserRepo,
	validator *helpers.Validator,
	permissions *helpers.Permissions,
) *IssueListHandler {
	return &IssueListHandler{
		issueRepo:   issueRepo,
		userRepo:    userRepo,
		validator:   validator,
		permissions: permissions,
		checks:      requestChecks{userRepo: userRepo, permissions: permissions},
	}
}

// Register adds the project's paginated issue routes to the workspace group.
func (h *IssueListHandler) Register(r gin.IRouter) {
	g := r.Group("/projects/:projectId/issues")
	g.GET("/list", h.GetProjectIssuesList)
	g.GET("/summary", h.GetProjectIssuesSummary)
}

// RegisterTeam adds the team's paginated issue routes. r must be gated by TeamMember.
func (h *IssueListHandler) RegisterTeam(r gin.IRouter) {
	g := r.Group("/issues")
	g.GET("/list", h.GetTeamIssuesList)
	g.GET("/summary", h.GetTeamIssuesSummary)
}

// RegisterMe adds the caller's own paginated issue routes.
func (h *IssueListHandler) RegisterMe(r gin.IRouter) {
	g := r.Group("/issues")
	g.GET("/list", h.GetMyIssuesList)
	g.GET("/summary", h.GetMyIssuesSummary)
}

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

func parseIssueCursor(c *gin.Context) (*repository.IssueCursor, bool) {
	cursor, err := repository.DecodeCursor(c.Query("cursor"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid cursor"})
		return nil, false
	}
	return cursor, true
}

func (h *IssueListHandler) GetTeamIssuesList(c *gin.Context) {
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

	cursor, ok := parseIssueCursor(c)
	if !ok {
		return
	}
	sortField, sortDir := helpers.ParseIssueSort(c)
	condition, args, _ := visibility.Predicate()

	teamID := t.ID
	result, err := h.issueRepo.ListIssues(c.Request.Context(), repository.IssueListParams{
		Scope: repository.IssueScope{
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

func (h *IssueListHandler) GetTeamIssuesSummary(c *gin.Context) {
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

	teamID := t.ID
	summary, err := h.issueRepo.SummarizeIssues(c.Request.Context(), repository.IssueSummaryParams{
		Scope: repository.IssueScope{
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

func (h *IssueListHandler) GetProjectIssuesList(c *gin.Context) {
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

	cursor, ok := parseIssueCursor(c)
	if !ok {
		return
	}
	sortField, sortDir := helpers.ParseIssueSort(c)
	condition, args, _ := visibility.Predicate()

	projectID := p.ID
	result, err := h.issueRepo.ListIssues(c.Request.Context(), repository.IssueListParams{
		Scope: repository.IssueScope{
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

func (h *IssueListHandler) GetProjectIssuesSummary(c *gin.Context) {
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

	projectID := p.ID
	summary, err := h.issueRepo.SummarizeIssues(c.Request.Context(), repository.IssueSummaryParams{
		Scope: repository.IssueScope{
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

func (h *IssueListHandler) GetMyIssuesList(c *gin.Context) {
	wID, ok := h.checks.parseWorkspaceQuery(c)
	if !ok {
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	visibility, err := h.permissions.LoadIssueVisibility(c.Request.Context(), wID, currentUser.ID)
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
	result, err := h.issueRepo.ListIssues(c.Request.Context(), repository.IssueListParams{
		Scope: repository.IssueScope{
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

func (h *IssueListHandler) GetMyIssuesSummary(c *gin.Context) {
	wID, ok := h.checks.parseWorkspaceQuery(c)
	if !ok {
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	visibility, err := h.permissions.LoadIssueVisibility(c.Request.Context(), wID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}
	condition, args, _ := visibility.Predicate()

	assigneeID := currentUser.ID
	summary, err := h.issueRepo.SummarizeIssues(c.Request.Context(), repository.IssueSummaryParams{
		Scope: repository.IssueScope{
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
