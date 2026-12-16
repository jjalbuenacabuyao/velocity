package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
)

type IssueSubscriptionHandler struct {
	issueSubscriberRepo *repository.IssueSubscriberRepo
	userRepo            *repository.UserRepo
	validator           *helpers.Validator
}

func NewIssueSubscriptionHandler(
	issueSubscriberRepo *repository.IssueSubscriberRepo,
	userRepo *repository.UserRepo,
	validator *helpers.Validator,
) *IssueSubscriptionHandler {
	return &IssueSubscriptionHandler{
		issueSubscriberRepo: issueSubscriberRepo,
		userRepo:            userRepo,
		validator:           validator,
	}
}

// Register adds the issue subscription routes to the workspace group.
func (h *IssueSubscriptionHandler) Register(r gin.IRouter) {
	g := r.Group("/issues/:issueId/subscription")
	g.GET("", h.GetIssueSubscription)
	g.POST("", h.SubscribeToIssue)
	g.DELETE("", h.UnsubscribeFromIssue)
}

func (h *IssueSubscriptionHandler) GetIssueSubscription(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issue, err := h.validator.ValidateIssueInWorkspace(c.Request.Context(), c.Param("issueId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	subscribed, err := h.issueSubscriberRepo.IsIssueSubscribed(c.Request.Context(), issue.ID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"subscribed": subscribed})
}

func (h *IssueSubscriptionHandler) SubscribeToIssue(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issue, err := h.validator.ValidateIssueInWorkspace(c.Request.Context(), c.Param("issueId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	if err := h.issueSubscriberRepo.SubscribeToIssue(c.Request.Context(), issue.ID, currentUser.ID, currentUser.ID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"subscribed": true})
}

func (h *IssueSubscriptionHandler) UnsubscribeFromIssue(c *gin.Context) {
	w, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issue, err := h.validator.ValidateIssueInWorkspace(c.Request.Context(), c.Param("issueId"), w.ID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	if issue.AssigneeID != nil && *issue.AssigneeID == currentUser.ID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Assignees cannot unsubscribe from an issue they are assigned to"})
		return
	}

	if err := h.issueSubscriberRepo.UnsubscribeFromIssue(c.Request.Context(), issue.ID, currentUser.ID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"subscribed": false})
}
