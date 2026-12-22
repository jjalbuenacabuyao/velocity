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
	// MaxPendingUploads is how many uploads a user may have that aren't on
	// anything yet. Abandoned ones stay for a day, so it bounds what that holds.
	MaxPendingUploads = 2 * MaxAttachmentsPerIssue
)

// Attachment is a file on an issue or a sprint, or on one of their comments. It
// is first an upload that only its uploader knows of, and becomes an attachment
// once AttachedAt is set.
type Attachment struct {
	ID uuid.UUID `json:"id"`
	Subject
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

type UploadRef struct {
	ID uuid.UUID `json:"id"`
}

func UploadIDs(refs []UploadRef) []uuid.UUID {
	ids := make([]uuid.UUID, len(refs))
	for i, ref := range refs {
		ids[i] = ref.ID
	}

	return ids
}

type AttachmentView struct {
	Attachment
	URL string `json:"url"`
}

func DescribeAttachments(workspaceID uuid.UUID, attachments []Attachment) []AttachmentView {
	views := make([]AttachmentView, len(attachments))
	for i, attachment := range attachments {
		views[i] = AttachmentView{
			Attachment: attachment,
			URL: fmt.Sprintf("/api/workspaces/%s/%s/attachments/%s/file",
				workspaceID, attachment.Path(), attachment.ID),
		}
	}

	return views
}

func (a *Attachment) Directory() string {
	return "attachments/" + a.ID.String()
}

func (a *Attachment) File() string {
	return a.Directory() + "/file"
}

func (a *Attachment) Chunk(offset int64) string {
	return fmt.Sprintf("%s/chunk-%d", a.Directory(), offset)
}

// ClaimUploads puts the user's finished uploads on the subject, or on one of its
// comments when commentID isn't nil. It reports whether every ID named such an
// upload; when it didn't, roll the transaction back.
func ClaimUploads(ctx context.Context, subject Subject, userID uuid.UUID, commentID *uuid.UUID, ids []uuid.UUID) (bool, error) {
	if len(ids) == 0 {
		return true, nil
	}

	claimed, err := model.Query[Attachment]().
		WhereEq(subject.Column()).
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
