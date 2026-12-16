package handler

import (
	"context"
	"errors"
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
	"github.com/jjalbuenacabuyao/velocity/internal/utils"
	"gorm.io/gorm"
)

type IssueAttachmentHandler struct {
	issueAttachmentRepo *repository.IssueAttachmentRepo
	issueRepo           *repository.IssueRepo
	userRepo            *repository.UserRepo
	validator           *helpers.Validator
	permissions         *helpers.Permissions
	publisher           *helpers.IssuePublisher
	supabase            *utils.SupabaseClient
	checks              requestChecks
}

func NewIssueAttachmentHandler(
	issueAttachmentRepo *repository.IssueAttachmentRepo,
	issueRepo *repository.IssueRepo,
	userRepo *repository.UserRepo,
	validator *helpers.Validator,
	permissions *helpers.Permissions,
	publisher *helpers.IssuePublisher,
	supabase *utils.SupabaseClient,
) *IssueAttachmentHandler {
	return &IssueAttachmentHandler{
		issueAttachmentRepo: issueAttachmentRepo,
		issueRepo:           issueRepo,
		userRepo:            userRepo,
		validator:           validator,
		permissions:         permissions,
		publisher:           publisher,
		supabase:            supabase,
		checks:              requestChecks{userRepo: userRepo, permissions: permissions},
	}
}

// Register adds the issue attachment routes to the workspace group.
func (h *IssueAttachmentHandler) Register(r gin.IRouter) {
	g := r.Group("/issues/:issueId/attachments")
	g.GET("", h.GetIssueAttachments)
	g.POST("", h.CreateIssueAttachments)
	g.DELETE("/:attachmentId", h.DeleteIssueAttachment)
}

// requireIssueEdit mirrors requireIssueView but asserts edit rights and hands
// back the caller, whose auth uid namespaces the attachment object paths.
// Returns ok=false after writing a response.
func (h *IssueAttachmentHandler) requireIssueEdit(c *gin.Context, workspaceID uuid.UUID, issue domain.Issue) (domain.User, bool) {
	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return domain.User{}, false
	}

	access, err := h.permissions.ResolveTeamAccess(c.Request.Context(), workspaceID, issue.TeamID, currentUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return domain.User{}, false
	}

	if !access.CanEditIssue(issue, currentUser.ID) {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return domain.User{}, false
	}

	return currentUser, true
}

// resolveIssueForAttachments runs the guard chain every attachment handler
// shares: the issue must exist, belong to the workspace on the context, and be
// visible to the caller. Returns ok=false after writing a response.
func (h *IssueAttachmentHandler) resolveIssueForAttachments(c *gin.Context) (domain.Workspace, domain.Issue, bool) {
	issueID, err := uuid.Parse(c.Param("issueId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return domain.Workspace{}, domain.Issue{}, false
	}

	workspace, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return domain.Workspace{}, domain.Issue{}, false
	}

	issue, err := h.issueRepo.GetIssueByID(c.Request.Context(), issueID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
			return domain.Workspace{}, domain.Issue{}, false
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return domain.Workspace{}, domain.Issue{}, false
	}

	if issue.WorkspaceID != workspace.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return domain.Workspace{}, domain.Issue{}, false
	}

	return workspace, issue, true
}

func (h *IssueAttachmentHandler) GetIssueAttachments(c *gin.Context) {
	workspace, issue, ok := h.resolveIssueForAttachments(c)
	if !ok {
		return
	}

	if ok := h.checks.requireIssueView(c, workspace.ID, issue); !ok {
		return
	}

	attachments, err := h.issueAttachmentRepo.GetIssueAttachments(c.Request.Context(), issue.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, attachments)
}

func (h *IssueAttachmentHandler) CreateIssueAttachments(c *gin.Context) {
	type CreateIssueAttachmentsRequest struct {
		Attachments []helpers.AttachmentInput `json:"attachments"`
	}

	workspace, issue, ok := h.resolveIssueForAttachments(c)
	if !ok {
		return
	}

	currentUser, ok := h.requireIssueEdit(c, workspace.ID, issue)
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

	attachments, err := h.validator.ValidateIssueAttachmentInputs(req.Attachments, supabaseUserID(currentUser), issue.ID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Files arrive one upload at a time, so the cap has to count what the issue
	// already carries, not just this request.
	existing, err := h.issueAttachmentRepo.CountIssueAttachments(c.Request.Context(), issue.ID)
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

	created, err := h.issueAttachmentRepo.CreateIssueAttachments(c.Request.Context(), issue.ID, attachments)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	h.publisher.PublishIssueFeedUpdated(c.Request.Context(), issue)

	c.JSON(http.StatusCreated, created)
}

func (h *IssueAttachmentHandler) DeleteIssueAttachment(c *gin.Context) {
	workspace, issue, ok := h.resolveIssueForAttachments(c)
	if !ok {
		return
	}

	if _, ok := h.requireIssueEdit(c, workspace.ID, issue); !ok {
		return
	}

	attachmentID, err := uuid.Parse(c.Param("attachmentId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	attachment, err := h.issueAttachmentRepo.GetIssueAttachmentByID(c.Request.Context(), attachmentID)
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

	if err := h.issueAttachmentRepo.DeleteIssueAttachment(c.Request.Context(), attachment.ID); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Attachment not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	h.publisher.PublishIssueFeedUpdated(c.Request.Context(), issue)

	c.Status(http.StatusNoContent)

	utils.Go(c.Request.Context(), "issue-attachment.delete.storage-cleanup", func(ctx context.Context) {
		if err := h.supabase.RemoveSupabaseObjects(ctx, helpers.IssueAttachmentBucket, []string{attachment.Path}); err != nil {
			slog.Error("failed to remove issue attachment object", "path", attachment.Path, "error", err)
		}
	})
}
