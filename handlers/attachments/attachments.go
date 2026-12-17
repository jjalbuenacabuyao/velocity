// Package attachments handles the files on an issue, and sends the bytes of
// those and of the files on its comments.
package attachments

import (
	"context"
	"net/http"
	"slices"

	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"
	"go.laravel.com/storage"
	"go.laravel.com/web"

	"app/events"
	"app/handlers/access"
	"app/models"
	"app/policies"
)

type StoreAttachments struct {
	Attachments []models.UploadRef `json:"attachments"`
}

// inline are the types a browser may show in place. Everything else is only
// ever downloaded.
var inline = []string{"image/png", "image/jpeg", "image/gif", "image/webp", "image/bmp"}

// Index lists the issue's own files, oldest first.
func Index(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	records, err := onIssue(issue).OrderBy("attached_at").OrderBy("created_at").OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(models.DescribeAttachments(workspace.ID, records))
}

// Store puts finished uploads on the issue.
func Store(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.EditIssue)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreAttachments]()
	if err != nil {
		return web.Fail(err)
	}
	ids := models.UploadIDs(form.Attachments)
	if len(ids) == 0 {
		return web.Abortf(http.StatusBadRequest, "Invalid attachment")
	}

	user := r.User[models.User]()
	var records []models.Attachment
	err = db.Transaction(r, func(ctx context.Context) error {
		// The lock keeps two requests from passing the limit together.
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		existing, err := onIssue(issue).Count(ctx)
		if err != nil {
			return err
		}
		if existing+len(ids) > models.MaxAttachmentsPerIssue {
			return web.Errorf(http.StatusBadRequest, "Attachment limit reached for this issue")
		}
		claimed, err := models.ClaimUploads(ctx, issue.ID, user.ID, nil, ids)
		if err != nil {
			return err
		}
		if !claimed {
			return web.Errorf(http.StatusBadRequest, "Invalid attachment")
		}

		records, err = model.Query[models.Attachment]().WhereIn("id", ids).OrderBy("created_at").OrderBy("id").Get(ctx)
		if err != nil {
			return err
		}

		return event.Dispatch(ctx, events.IssueFeedChanged{WorkspaceID: workspace.ID, IssueID: issue.ID})
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(models.DescribeAttachments(workspace.ID, records))
}

// Show sends the file of an attachment on the issue or on one of its comments.
func Show(r *web.Request) *web.Response {
	_, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	record, err := model.Query[models.Attachment]().
		WhereEq("issue_id", issue.ID).
		WhereNotNull("attached_at").
		FromRoute(r, "attachment")
	if err != nil {
		return web.Fail(err)
	}

	send := web.DiskDownload(storage.From(r), record.File(), record.FileName)
	if slices.Contains(inline, record.MimeType) {
		send = web.DiskFile(storage.From(r), record.File()).WithHeader("Content-Type", record.MimeType)
	}

	// Private: the next person at a shared cache has not been checked.
	return send.WithHeader("Cache-Control", "private, max-age=3600")
}

// Destroy removes one of the issue's own files. Whoever may edit the issue may
// remove any of them; a comment's files are its author's to change.
func Destroy(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.EditIssue)
	if err != nil {
		return web.Fail(err)
	}

	record, err := onIssue(issue).FromRoute(r, "attachment")
	if err != nil {
		return web.Fail(err)
	}
	if err := model.Delete(r, &record); err != nil {
		return web.Fail(err)
	}
	models.DeleteAttachmentFiles(r, []models.Attachment{record})
	if err := event.Dispatch(r, events.IssueFeedChanged{WorkspaceID: workspace.ID, IssueID: issue.ID}); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// onIssue is the files on the issue itself, not those on its comments.
func onIssue(issue models.Issue) *model.Builder[models.Attachment] {
	return model.Query[models.Attachment]().
		WhereEq("issue_id", issue.ID).
		WhereNull("comment_id").
		WhereNotNull("attached_at")
}
