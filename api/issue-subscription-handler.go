package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/helpers"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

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
