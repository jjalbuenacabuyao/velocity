package models

import (
	"context"
	"fmt"
	"log/slog"
	"time"
	"uuid"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/storage"
)

const (
	MaxAttachmentBytes       = 20 << 20
	MaxAttachmentsPerIssue   = 20
	MaxAttachmentsPerComment = 10
)

// Attachment is a file on an issue, or on one of its comments. It is first an
// upload that only its uploader knows of, and becomes an attachment once
// AttachedAt is set.
type Attachment struct {
	ID          uuid.UUID  `json:"id"`
	IssueID     uuid.UUID  `json:"issueId"`
	CommentID   *uuid.UUID `json:"commentId"`
	CreatedByID *uuid.UUID `json:"createdById"`
	FileName    string     `json:"fileName"`
	// MimeType is read from the file's own bytes, not taken from the uploader.
	MimeType   string     `json:"mimeType"`
	Size       int64      `json:"size"`
	Received   int64      `json:"-"`
	AttachedAt *time.Time `json:"-"`
	CreatedAt  time.Time  `json:"createdAt"`
	UpdatedAt  time.Time  `json:"updatedAt"`
}

// UploadRef names a finished upload, or a file a comment already has.
type UploadRef struct {
	ID uuid.UUID `json:"id"`
}

// UploadIDs are the IDs that refs name, in order.
func UploadIDs(refs []UploadRef) []uuid.UUID {
	ids := make([]uuid.UUID, len(refs))
	for i, ref := range refs {
		ids[i] = ref.ID
	}

	return ids
}

// AttachmentView is how the API describes an attachment.
type AttachmentView struct {
	Attachment
	URL string `json:"url"`
}

// DescribeAttachments adds to each attachment the address of its file.
func DescribeAttachments(workspaceID uuid.UUID, attachments []Attachment) []AttachmentView {
	views := make([]AttachmentView, len(attachments))
	for i, attachment := range attachments {
		views[i] = AttachmentView{
			Attachment: attachment,
			URL: fmt.Sprintf("/api/workspaces/%s/issues/%s/attachments/%s/file",
				workspaceID, attachment.IssueID, attachment.ID),
		}
	}

	return views
}

// Directory holds everything the attachment has on the default disk.
func (a *Attachment) Directory() string {
	return "attachments/" + a.ID.String()
}

// File is the finished file.
func (a *Attachment) File() string {
	return a.Directory() + "/file"
}

// Chunk is the part of an unfinished upload that starts at offset.
func (a *Attachment) Chunk(offset int64) string {
	return fmt.Sprintf("%s/chunk-%d", a.Directory(), offset)
}

// ClaimUploads puts the user's finished uploads on the issue, or on one of its
// comments when commentID isn't nil. It reports whether every ID named such an
// upload; when it didn't, roll the transaction back.
func ClaimUploads(ctx context.Context, issueID, userID uuid.UUID, commentID *uuid.UUID, ids []uuid.UUID) (bool, error) {
	if len(ids) == 0 {
		return true, nil
	}

	claimed, err := model.Query[Attachment]().
		WhereEq("issue_id", issueID).
		WhereEq("created_by_id", userID).
		WhereNull("attached_at").
		WhereColumn("received", "=", "size").
		WhereIn("id", ids).
		Update(ctx, db.Values{"comment_id": commentID, "attached_at": date.Now(ctx)})

	return claimed == int64(len(ids)), err
}

// DeleteAttachmentFiles removes the files of attachments whose rows are gone.
// Call it after the transaction that deleted them. A file that can't be
// removed is only logged: the deletion it belongs to has already happened.
func DeleteAttachmentFiles(ctx context.Context, attachments []Attachment) {
	ctx = context.WithoutCancel(ctx)

	for _, attachment := range attachments {
		if err := storage.From(ctx).DeleteDirectory(ctx, attachment.Directory()); err != nil {
			slog.ErrorContext(ctx, "Attachment files were not removed", "attachment", attachment.ID, "error", err)
		}
	}
}
