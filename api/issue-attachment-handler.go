package api

import (
	"errors"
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

// requireIssueEdit mirrors requireIssueView but asserts edit rights and hands
// back the caller, whose auth uid namespaces the attachment object paths.
// Returns ok=false after writing a response.
func requireIssueEdit(c *gin.Context, workspaceID uuid.UUID, issue models.Issue) (models.User, bool) {
	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return models.User{}, false
	}

	access, err := helpers.ResolveTeamAccess(c.Request.Context(), workspaceID, issue.TeamID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return models.User{}, false
	}

	if !access.CanEditIssue(issue, currentUser.ID) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return models.User{}, false
	}

	return currentUser, true
}

// resolveIssueForAttachments runs the guard chain every attachment handler
// shares: the issue must exist, belong to the workspace on the context, and be
// visible to the caller. Returns ok=false after writing a response.
func resolveIssueForAttachments(c *gin.Context) (models.Workspace, models.Issue, bool) {
	issueID, err := uuid.Parse(c.Param("issueId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return models.Workspace{}, models.Issue{}, false
	}

	workspace, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return models.Workspace{}, models.Issue{}, false
	}

	issue, err := repo.GetIssueByID(c.Request.Context(), issueID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
			return models.Workspace{}, models.Issue{}, false
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return models.Workspace{}, models.Issue{}, false
	}

	if issue.WorkspaceID != workspace.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return models.Workspace{}, models.Issue{}, false
	}

	return workspace, issue, true
}

func GetIssueAttachments(c *gin.Context) {
	workspace, issue, ok := resolveIssueForAttachments(c)
	if !ok {
		return
	}

	if ok := requireIssueView(c, workspace.ID, issue); !ok {
		return
	}

	attachments, err := repo.GetIssueAttachments(c.Request.Context(), issue.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, attachments)
}

func CreateIssueAttachments(c *gin.Context) {
	type CreateIssueAttachmentsRequest struct {
		Attachments []helpers.AttachmentInput `json:"attachments"`
	}

	workspace, issue, ok := resolveIssueForAttachments(c)
	if !ok {
		return
	}

	currentUser, ok := requireIssueEdit(c, workspace.ID, issue)
	if !ok {
		return
	}

	var req CreateIssueAttachmentsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	if len(req.Attachments) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	attachments, err := helpers.ValidateIssueAttachmentInputs(req.Attachments, supabaseUserID(currentUser), issue.ID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Files arrive one upload at a time, so the cap has to count what the issue
	// already carries, not just this request.
	existing, err := repo.CountIssueAttachments(c.Request.Context(), issue.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	if existing+int64(len(attachments)) > helpers.MaxAttachmentsPerIssue {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Attachment limit reached for this issue"})
		return
	}

	for i := range attachments {
		attachments[i].CreatedByID = currentUser.ID
	}

	created, err := repo.CreateIssueAttachments(c.Request.Context(), issue.ID, attachments)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	realtime.DefaultHub.PublishToWorkspace(workspace.ID, "issue:feed-updated", gin.H{"issueId": issue.ID})

	c.JSON(http.StatusCreated, created)
}

func DeleteIssueAttachment(c *gin.Context) {
	workspace, issue, ok := resolveIssueForAttachments(c)
	if !ok {
		return
	}

	if _, ok := requireIssueEdit(c, workspace.ID, issue); !ok {
		return
	}

	attachmentID, err := uuid.Parse(c.Param("attachmentId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	attachment, err := repo.GetIssueAttachmentByID(c.Request.Context(), attachmentID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Attachment not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	if attachment.IssueID != issue.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Attachment not found"})
		return
	}

	if err := repo.DeleteIssueAttachment(c.Request.Context(), attachment.ID); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Attachment not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	// The row is already gone and the caller's action succeeded; a Storage
	// hiccup leaves an orphaned object, which the account purge sweeps later.
	if err := utils.RemoveSupabaseObjects(c.Request.Context(), helpers.IssueAttachmentBucket, []string{attachment.Path}); err != nil {
		slog.Error("failed to remove issue attachment object", "path", attachment.Path, "error", err)
	}

	realtime.DefaultHub.PublishToWorkspace(workspace.ID, "issue:feed-updated", gin.H{"issueId": issue.ID})

	c.Status(http.StatusNoContent)
}
