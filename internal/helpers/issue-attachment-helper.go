package helpers

import (
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

const (
	MaxAttachmentsPerIssue = 20
	IssueAttachmentBucket = "issue-attachments"
)

func (val *Validator) ValidateIssueAttachmentInputs(
	inputs []AttachmentInput,
	supabaseUserID string,
	issueID uuid.UUID,
) ([]domain.IssueAttachment, error) {
	fields, err := validateAttachmentInputs(
		inputs,
		supabaseUserID,
		issueID,
		IssueAttachmentBucket,
		MaxAttachmentsPerIssue,
		val.supabaseURL,
	)
	if err != nil {
		return nil, err
	}

	attachments := make([]domain.IssueAttachment, 0, len(fields))
	for _, field := range fields {
		attachments = append(attachments, domain.IssueAttachment{
			FileName: field.FileName,
			Path:     field.Path,
			URL:      field.URL,
			MimeType: field.MimeType,
			Size:     field.Size,
		})
	}

	return attachments, nil
}
