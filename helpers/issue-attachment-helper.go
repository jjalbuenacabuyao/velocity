package helpers

import (
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
)

const (
	MaxAttachmentsPerIssue = 20
	IssueAttachmentBucket = "issue-attachments"
)

func ValidateIssueAttachmentInputs(
	inputs []AttachmentInput,
	supabaseUserID string,
	issueID uuid.UUID,
) ([]models.IssueAttachment, error) {
	fields, err := validateAttachmentInputs(
		inputs,
		supabaseUserID,
		issueID,
		IssueAttachmentBucket,
		MaxAttachmentsPerIssue,
	)
	if err != nil {
		return nil, err
	}

	attachments := make([]models.IssueAttachment, 0, len(fields))
	for _, field := range fields {
		attachments = append(attachments, models.IssueAttachment{
			FileName: field.FileName,
			Path:     field.Path,
			URL:      field.URL,
			MimeType: field.MimeType,
			Size:     field.Size,
		})
	}

	return attachments, nil
}
