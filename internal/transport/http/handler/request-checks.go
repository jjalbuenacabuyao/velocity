package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
)

// requestChecks holds the request guards that several handlers share. Each one
// writes the error response itself and returns ok=false.
type requestChecks struct {
	userRepo    *repository.UserRepo
	permissions *helpers.Permissions
}

// requireIssueView aborts with the right status unless the current user may see
// the issue (reporters only see issues they created). Returns ok=false after
// writing a response.
func (h *requestChecks) requireIssueView(c *gin.Context, workspaceID uuid.UUID, issue domain.Issue) bool {
	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return false
	}

	access, err := h.permissions.ResolveTeamAccess(c.Request.Context(), workspaceID, issue.TeamID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return false
	}

	if !access.CanViewIssue(issue, currentUser.ID) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return false
	}

	return true
}

// loadIssueVisibility resolves the current user's issue-read reach in a
// workspace, writing an error response and returning ok=false on failure.
func (h *requestChecks) loadIssueVisibility(c *gin.Context, workspaceID uuid.UUID) (helpers.IssueVisibility, bool) {
	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return helpers.IssueVisibility{}, false
	}

	visibility, err := h.permissions.LoadIssueVisibility(c.Request.Context(), workspaceID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return helpers.IssueVisibility{}, false
	}

	return visibility, true
}

// parseWorkspaceQuery reads the ?workspaceId= param and confirms the caller is a
// member of it. The /me routes sit outside the WorkspaceMember middleware, so
// they must prove membership themselves rather than trust the query param.
func (h *requestChecks) parseWorkspaceQuery(c *gin.Context) (uuid.UUID, bool) {
	wIDstr := c.Query("workspaceId")
	if wIDstr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return uuid.UUID{}, false
	}

	wID, err := uuid.Parse(wIDstr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return uuid.UUID{}, false
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return uuid.UUID{}, false
	}

	if err := h.permissions.RequireWorkspaceMembership(c.Request.Context(), wID, currentUser.ID); err != nil {
		c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
		return uuid.UUID{}, false
	}

	return wID, true
}
