package helpers

import (
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

const (
	// MaxAttachmentsPerComment caps how many files one comment can carry.
	MaxAttachmentsPerComment = 10

	commentAttachmentBucket = "comment-attachments"
)

func (val *Validator) ValidateAttachmentInputs(
	inputs []AttachmentInput,
	supabaseUserID string,
	issueID uuid.UUID,
) ([]domain.CommentAttachment, error) {
	fields, err := validateAttachmentInputs(
		inputs,
		supabaseUserID,
		issueID,
		commentAttachmentBucket,
		MaxAttachmentsPerComment,
		val.supabaseURL,
	)
	if err != nil {
		return nil, err
	}

	attachments := make([]domain.CommentAttachment, 0, len(fields))
	for _, field := range fields {
		attachments = append(attachments, domain.CommentAttachment{
			FileName: field.FileName,
			Path:     field.Path,
			URL:      field.URL,
			MimeType: field.MimeType,
			Size:     field.Size,
		})
	}

	return attachments, nil
}
