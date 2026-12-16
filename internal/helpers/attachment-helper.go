package helpers

import (
	"errors"
	"fmt"
	"strings"

	"github.com/google/uuid"
)

const (
	MaxAttachmentBytes = 20 * 1024 * 1024

	maxFileNameLength     = 255
	maxMimeTypeLength     = 255
	defaultAttachmentMime = "application/octet-stream"
)

var ErrInvalidAttachment = errors.New("invalid attachment")

type AttachmentInput struct {
	ID       *string `json:"id"`
	FileName string  `json:"fileName"`
	Path     string  `json:"path"`
	URL      string  `json:"url"`
	MimeType string  `json:"mimeType"`
	Size     int64   `json:"size"`
}

type attachmentFields struct {
	FileName string
	Path     string
	URL      string
	MimeType string
	Size     int64
}

func validateAttachmentInputs(
	inputs []AttachmentInput,
	supabaseUserID string,
	issueID uuid.UUID,
	bucket string,
	maxCount int,
	supabaseURL string,
) ([]attachmentFields, error) {
	if len(inputs) == 0 {
		return []attachmentFields{}, nil
	}

	if len(inputs) > maxCount {
		return nil, fmt.Errorf("%w: at most %d files", ErrInvalidAttachment, maxCount)
	}

	if supabaseUserID == "" {
		return nil, fmt.Errorf("%w: unknown uploader", ErrInvalidAttachment)
	}

	pathPrefix := fmt.Sprintf("%s/%s/", supabaseUserID, issueID)
	urlPrefix := fmt.Sprintf(
		"%s/storage/v1/object/public/%s/",
		strings.TrimSuffix(supabaseURL, "/"),
		bucket,
	)

	attachments := make([]attachmentFields, 0, len(inputs))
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

		attachments = append(attachments, attachmentFields{
			FileName: fileName,
			Path:     input.Path,
			URL:      input.URL,
			MimeType: mimeType,
			Size:     input.Size,
		})
	}

	return attachments, nil
}
