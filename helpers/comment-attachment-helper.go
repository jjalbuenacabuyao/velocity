package helpers

import (
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
)

const (
	// MaxAttachmentsPerComment caps how many files one comment can carry.
	MaxAttachmentsPerComment = 10

	commentAttachmentBucket = "comment-attachments"
)

func ValidateAttachmentInputs(
	inputs []AttachmentInput,
	supabaseUserID string,
	issueID uuid.UUID,
) ([]models.CommentAttachment, error) {
	fields, err := validateAttachmentInputs(
		inputs,
		supabaseUserID,
		issueID,
		commentAttachmentBucket,
		MaxAttachmentsPerComment,
	)
	if err != nil {
		return nil, err
	}

	attachments := make([]models.CommentAttachment, 0, len(fields))
	for _, field := range fields {
		attachments = append(attachments, models.CommentAttachment{
			FileName: field.FileName,
			Path:     field.Path,
			URL:      field.URL,
			MimeType: field.MimeType,
			Size:     field.Size,
		})
	}

	return attachments, nil
}
