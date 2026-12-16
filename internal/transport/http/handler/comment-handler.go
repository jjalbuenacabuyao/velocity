package handler

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
	"github.com/jjalbuenacabuyao/velocity/internal/utils"
	"gorm.io/gorm"
)

type CommentHandler struct {
	commentAttachmentRepo *repository.CommentAttachmentRepo
	commentRepo           *repository.CommentRepo
	issueRepo             *repository.IssueRepo
	userRepo              *repository.UserRepo
	validator             *helpers.Validator
	publisher             *helpers.IssuePublisher
	notifier              *helpers.Notifier
	checks                requestChecks
}

func NewCommentHandler(
	commentAttachmentRepo *repository.CommentAttachmentRepo,
	commentRepo *repository.CommentRepo,
	issueRepo *repository.IssueRepo,
	userRepo *repository.UserRepo,
	validator *helpers.Validator,
	permissions *helpers.Permissions,
	publisher *helpers.IssuePublisher,
	notifier *helpers.Notifier,
) *CommentHandler {
	return &CommentHandler{
		commentAttachmentRepo: commentAttachmentRepo,
		commentRepo:           commentRepo,
		issueRepo:             issueRepo,
		userRepo:              userRepo,
		validator:             validator,
		publisher:             publisher,
		notifier:              notifier,
		checks:                requestChecks{userRepo: userRepo, permissions: permissions},
	}
}

// Register adds the issue comment routes to the workspace group.
func (h *CommentHandler) Register(r gin.IRouter) {
	g := r.Group("/issues/:issueId/comments")
	g.GET("", h.GetIssueComments)
	g.POST("", h.CreateComment)
	g.PATCH("/:commentId", h.UpdateComment)
	g.DELETE("/:commentId", h.DeleteComment)
}

func (h *CommentHandler) GetIssueComments(c *gin.Context) {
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

	if ok := h.checks.requireIssueView(c, workspace.ID, issue); !ok {
		return
	}

	comments, err := h.commentRepo.GetCommentsByIssueID(c.Request.Context(), issueID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, comments)
}

// splitAttachmentInputs separates an edit's attachment set into the ids that
// stay and the freshly uploaded entries, refusing ids that were never on this
// comment.
func splitAttachmentInputs(
	inputs []helpers.AttachmentInput,
	existingIDs []uuid.UUID,
) ([]uuid.UUID, []helpers.AttachmentInput, error) {
	existing := make(map[uuid.UUID]struct{}, len(existingIDs))
	for _, id := range existingIDs {
		existing[id] = struct{}{}
	}

	kept := make([]uuid.UUID, 0, len(inputs))
	added := make([]helpers.AttachmentInput, 0, len(inputs))

	for _, input := range inputs {
		if input.ID == nil {
			added = append(added, input)
			continue
		}

		id, err := uuid.Parse(*input.ID)
		if err != nil {
			return nil, nil, helpers.ErrInvalidAttachment
		}

		if _, ok := existing[id]; !ok {
			return nil, nil, helpers.ErrInvalidAttachment
		}

		kept = append(kept, id)
	}

	return kept, added, nil
}

// supabaseUserID is the auth uid the attachment object paths are namespaced by.
// It is unset only for users provisioned outside Supabase, who therefore cannot
// have uploaded anything.
func supabaseUserID(user domain.User) string {
	if user.SupabaseUserID == nil {
		return ""
	}

	return *user.SupabaseUserID
}

func (h *CommentHandler) CreateComment(c *gin.Context) {
	// Content is optional: a comment carrying only files is legitimate. The
	// "at least one of the two" rule is enforced below.
	type CreateCommentRequest struct {
		Content         string                    `json:"content"`
		ParentCommentID *string                   `json:"parentCommentId"`
		Attachments     []helpers.AttachmentInput `json:"attachments"`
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

	if ok := h.checks.requireIssueView(c, workspace.ID, issue); !ok {
		return
	}

	var req CreateCommentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	if strings.TrimSpace(req.Content) == "" && len(req.Attachments) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	attachments, err := h.validator.ValidateAttachmentInputs(req.Attachments, supabaseUserID(currentUser), issue.ID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	for i := range attachments {
		attachments[i].CreatedByID = currentUser.ID
	}

	var parentCommentID *uuid.UUID
	if req.ParentCommentID != nil {
		parent, err := h.validator.ValidateCommentExist(c.Request.Context(), *req.ParentCommentID)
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

	commentModel := domain.Comment{
		Content:         utils.SanitizeRichText(req.Content),
		IssueID:         issue.ID,
		ParentCommentID: parentCommentID,
		Attachments:     attachments,
	}
	commentModel.CreatedByID = currentUser.ID

	comment, err := h.commentRepo.CreateComment(c.Request.Context(), commentModel)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusCreated, comment)

	utils.Go(c.Request.Context(), "comment.create.side-effects", func(ctx context.Context) {
		message := "commented on this issue"
		h.notifier.NotifySubscribers(ctx, issue, currentUser, domain.NotificationTypeComment, message)
		h.publisher.PublishIssueFeedUpdated(ctx, issue)
	})
}

func (h *CommentHandler) UpdateComment(c *gin.Context) {
	// A nil Attachments leaves the current set alone; a present one replaces it,
	// keeping the entries that carry an id and inserting the rest.
	type UpdateCommentRequest struct {
		Content     string                     `json:"content"`
		Attachments *[]helpers.AttachmentInput `json:"attachments"`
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

	comment, err := h.validator.ValidateCommentExist(c.Request.Context(), c.Param("commentId"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Comment not found"})
		return
	}

	if comment.IssueID != issue.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Comment not found"})
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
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

	existingAttachmentIDs, err := h.commentAttachmentRepo.GetCommentAttachmentIDs(c.Request.Context(), comment.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	remainingAttachments := len(existingAttachmentIDs)
	if req.Attachments != nil {
		remainingAttachments = len(*req.Attachments)
	}

	if strings.TrimSpace(req.Content) == "" && remainingAttachments == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	if req.Attachments != nil {
		keptIDs, added, err := splitAttachmentInputs(*req.Attachments, existingAttachmentIDs)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		validated, err := h.validator.ValidateAttachmentInputs(added, supabaseUserID(currentUser), issue.ID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		if len(keptIDs)+len(validated) > helpers.MaxAttachmentsPerComment {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
			return
		}

		for i := range validated {
			validated[i].CreatedByID = currentUser.ID
		}

		if err := h.commentAttachmentRepo.ReplaceCommentAttachments(c.Request.Context(), comment.ID, keptIDs, validated); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
			return
		}
	}

	updatedComment, err := h.commentRepo.UpdateCommentContent(c.Request.Context(), comment.ID, utils.SanitizeRichText(req.Content))
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Comment not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	h.publisher.PublishIssueFeedUpdated(c.Request.Context(), issue)

	c.JSON(http.StatusOK, updatedComment)
}

func (h *CommentHandler) DeleteComment(c *gin.Context) {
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

	comment, err := h.validator.ValidateCommentExist(c.Request.Context(), c.Param("commentId"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Comment not found"})
		return
	}

	if comment.IssueID != issue.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Comment not found"})
		return
	}

	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	if comment.CreatedByID != currentUser.ID {
		c.JSON(http.StatusForbidden, gin.H{"error": "You can only delete your own comment"})
		return
	}

	if err := h.commentRepo.DeleteComment(c.Request.Context(), comment); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Comment not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	h.publisher.PublishIssueFeedUpdated(c.Request.Context(), issue)

	c.Status(http.StatusNoContent)
}
