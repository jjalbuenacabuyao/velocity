package api

import (
	"errors"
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

func GetIssueComments(c *gin.Context) {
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

	if ok := requireIssueView(c, workspace.ID, issue); !ok {
		return
	}

	comments, err := repo.GetCommentsByIssueID(c.Request.Context(), issueID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, comments)
}

// requireIssueView aborts with the right status unless the current user may see
// the issue (reporters only see issues they created). Returns ok=false after
// writing a response.
func requireIssueView(c *gin.Context, workspaceID uuid.UUID, issue models.Issue) bool {
	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return false
	}

	access, err := helpers.ResolveTeamAccess(c.Request.Context(), workspaceID, issue.TeamID, currentUser.ID)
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

func CreateComment(c *gin.Context) {
	type CreateCommentRequest struct {
		Content         string  `json:"content" binding:"required"`
		ParentCommentID *string `json:"parentCommentId"`
	}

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

	if ok := requireIssueView(c, workspace.ID, issue); !ok {
		return
	}

	var req CreateCommentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	var parentCommentID *uuid.UUID
	if req.ParentCommentID != nil {
		parent, err := helpers.ValidateCommentExist(c.Request.Context(), *req.ParentCommentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		if parent.IssueID != issue.ID {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		if parent.ParentCommentID != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot reply to a reply"})
			return
		}

		parentCommentID = &parent.ID
	}

	commentModel := models.Comment{
		Content:         utils.Sanitize(req.Content),
		IssueID:         issue.ID,
		ParentCommentID: parentCommentID,
	}
	commentModel.CreatedByID = currentUser.ID

	comment, err := repo.CreateComment(c.Request.Context(), commentModel)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	message := "commented on this issue"
	helpers.NotifySubscribers(c.Request.Context(), issue, currentUser, models.NotificationTypeComment, message)
	realtime.DefaultHub.PublishToWorkspace(workspace.ID, "issue:feed-updated", gin.H{"issueId": issue.ID})

	c.JSON(http.StatusCreated, comment)
}

func UpdateComment(c *gin.Context) {
	type UpdateCommentRequest struct {
		Content string `json:"content" binding:"required"`
	}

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

	comment, err := helpers.ValidateCommentExist(c.Request.Context(), c.Param("commentId"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Comment not found"})
		return
	}

	if comment.IssueID != issue.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Comment not found"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	if comment.CreatedByID != currentUser.ID {
		c.JSON(http.StatusForbidden, gin.H{"error": "You can only edit your own comment"})
		return
	}

	var req UpdateCommentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	updatedComment, err := repo.UpdateCommentContent(c.Request.Context(), comment.ID, utils.Sanitize(req.Content))
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Comment not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	realtime.DefaultHub.PublishToWorkspace(workspace.ID, "issue:feed-updated", gin.H{"issueId": issue.ID})

	c.JSON(http.StatusOK, updatedComment)
}

func DeleteComment(c *gin.Context) {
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

	comment, err := helpers.ValidateCommentExist(c.Request.Context(), c.Param("commentId"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Comment not found"})
		return
	}

	if comment.IssueID != issue.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Comment not found"})
		return
	}

	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	if comment.CreatedByID != currentUser.ID {
		c.JSON(http.StatusForbidden, gin.H{"error": "You can only delete your own comment"})
		return
	}

	if err := repo.DeleteComment(c.Request.Context(), comment); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Comment not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	realtime.DefaultHub.PublishToWorkspace(workspace.ID, "issue:feed-updated", gin.H{"issueId": issue.ID})

	c.Status(http.StatusNoContent)
}
