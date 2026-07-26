package helpers

import (
	"errors"
	"fmt"
	"os"
	"strings"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
)

const (
	// MaxAttachmentsPerComment caps how many files one comment can carry.
	MaxAttachmentsPerComment = 10
	// MaxAttachmentBytes mirrors the 20MB per-file limit set on the bucket.
	MaxAttachmentBytes = 20 * 1024 * 1024

	attachmentBucket      = "comment-attachments"
	maxFileNameLength     = 255
	maxMimeTypeLength     = 255
	defaultAttachmentMime = "application/octet-stream"
)

// ErrInvalidAttachment is returned for any attachment the caller could not
// legitimately have uploaded, so handlers can answer with a flat 400.
var ErrInvalidAttachment = errors.New("invalid attachment")

// AttachmentInput is the wire shape a client sends after uploading the bytes
// straight to Supabase Storage. ID is set only for attachments that already
// exist on the comment (an edit that keeps them).
type AttachmentInput struct {
	ID       *string `json:"id"`
	FileName string  `json:"fileName"`
	Path     string  `json:"path"`
	URL      string  `json:"url"`
	MimeType string  `json:"mimeType"`
	Size     int64   `json:"size"`
}

// ValidateAttachmentInputs turns uploaded attachment metadata into models. The
// bytes never reach this server, so the object path is the only proof of
// ownership there is: it must sit under the caller's own auth-uid folder for
// this issue, and the URL must point into our bucket.
func ValidateAttachmentInputs(
	inputs []AttachmentInput,
	supabaseUserID string,
	issueID uuid.UUID,
) ([]models.CommentAttachment, error) {
	if len(inputs) == 0 {
		return []models.CommentAttachment{}, nil
	}

	if len(inputs) > MaxAttachmentsPerComment {
		return nil, fmt.Errorf("%w: at most %d files per comment", ErrInvalidAttachment, MaxAttachmentsPerComment)
	}

	if supabaseUserID == "" {
		return nil, fmt.Errorf("%w: unknown uploader", ErrInvalidAttachment)
	}

	pathPrefix := fmt.Sprintf("%s/%s/", supabaseUserID, issueID)
	urlPrefix := fmt.Sprintf(
		"%s/storage/v1/object/public/%s/",
		strings.TrimSuffix(os.Getenv("SUPABASE_URL"), "/"),
		attachmentBucket,
	)

	attachments := make([]models.CommentAttachment, 0, len(inputs))
	seen := make(map[string]struct{}, len(inputs))

	for _, input := range inputs {
		fileName := strings.TrimSpace(input.FileName)
		if fileName == "" || len(fileName) > maxFileNameLength {
			return nil, fmt.Errorf("%w: bad file name", ErrInvalidAttachment)
		}

		if input.Size <= 0 || input.Size > MaxAttachmentBytes {
			return nil, fmt.Errorf("%w: %s exceeds the %dMB limit", ErrInvalidAttachment, fileName, MaxAttachmentBytes/(1024*1024))
		}

		if !strings.HasPrefix(input.Path, pathPrefix) || strings.Contains(input.Path, "..") {
			return nil, fmt.Errorf("%w: bad object path", ErrInvalidAttachment)
		}

		if !strings.HasPrefix(input.URL, urlPrefix) {
			return nil, fmt.Errorf("%w: bad object url", ErrInvalidAttachment)
		}

		if _, duplicate := seen[input.Path]; duplicate {
			return nil, fmt.Errorf("%w: duplicate object path", ErrInvalidAttachment)
		}
		seen[input.Path] = struct{}{}

		mimeType := strings.TrimSpace(input.MimeType)
		if mimeType == "" {
			mimeType = defaultAttachmentMime
		}
		if len(mimeType) > maxMimeTypeLength {
			return nil, fmt.Errorf("%w: bad content type", ErrInvalidAttachment)
		}

		attachments = append(attachments, models.CommentAttachment{
			FileName: fileName,
			Path:     input.Path,
			URL:      input.URL,
			MimeType: mimeType,
			Size:     input.Size,
		})
	}

	return attachments, nil
}
