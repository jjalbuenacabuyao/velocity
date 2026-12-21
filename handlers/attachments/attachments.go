package attachments

import (
	"context"
	"net/http"
	"slices"

	"go.laravel.com/broadcast"
	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"
	"go.laravel.com/storage"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
)

type StoreAttachments struct {
	Attachments []models.UploadRef `json:"attachments"`
}

// inline are the types a browser may show in place. Everything else is only
// ever downloaded.
var inline = []string{"image/png", "image/jpeg", "image/gif", "image/webp", "image/bmp"}

func Index(r *web.Request) *web.Response {
	workspace, thread, err := access.Thread(r)
	if err != nil {
		return web.Fail(err)
	}

	records, err := own(thread).OrderBy("attached_at").OrderBy("created_at").OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(models.DescribeAttachments(workspace.ID, records))
}

func Store(r *web.Request) *web.Response {
	workspace, thread, err := access.EditableThread(r)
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
		existing, err := own(thread).Count(ctx)
		if err != nil {
			return err
		}
		if existing+len(ids) > models.MaxAttachmentsPerIssue {
			return web.Errorf(http.StatusBadRequest, "Attachment limit reached for this %s", thread.Noun())
		}
		claimed, err := models.ClaimUploads(ctx, thread.Subject(), user.ID, nil, ids)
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

		return event.Dispatch(broadcast.ToOthers(ctx), thread.FeedChanged())
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(models.DescribeAttachments(workspace.ID, records))
}

func Show(r *web.Request) *web.Response {
	_, thread, err := access.Thread(r)
	if err != nil {
		return web.Fail(err)
	}

	record, err := model.Query[models.Attachment]().
		WhereEq(thread.Subject().Column()).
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

// Destroy removes one of the issue's or sprint's own files. Whoever may change
// it may remove any of them; a comment's files are its author's to change.
func Destroy(r *web.Request) *web.Response {
	_, thread, err := access.EditableThread(r)
	if err != nil {
		return web.Fail(err)
	}

	record, err := own(thread).FromRoute(r, "attachment")
	if err != nil {
		return web.Fail(err)
	}
	if err := model.Delete(r, &record); err != nil {
		return web.Fail(err)
	}
	models.DeleteAttachmentFiles(r, []models.Attachment{record})
	if err := event.Dispatch(broadcast.ToOthers(r), thread.FeedChanged()); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

func own(thread models.Thread) *model.Builder[models.Attachment] {
	return model.Query[models.Attachment]().
		WhereEq(thread.Subject().Column()).
		WhereNull("comment_id").
		WhereNotNull("attached_at")
}
