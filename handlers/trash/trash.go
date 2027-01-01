// Package trash lists what was deleted from a workspace, and restores it or
// deletes it for good.
package trash

import (
	"context"
	"errors"
	"net/http"
	"time"
	"uuid"

	"go.laravel.com/broadcast"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

type item struct {
	models.TrashedItem
	DeletedBy models.Author `json:"deletedBy"`
	ExpiresAt time.Time     `json:"expiresAt"`
}

func Index(r *web.Request) *web.Response {
	_, trash, err := trashOf(r)
	if err != nil {
		return web.Fail(err)
	}

	records, err := trash.
		Select("id", "workspace_id", "team_id", "deleted_by_id", "type", "title", "issue_key", "created_at").
		OrderByDesc("created_at").
		OrderByDesc("id").
		Get[models.TrashedItem](r)
	if err != nil {
		return web.Fail(err)
	}

	ids := make([]*uuid.UUID, len(records))
	for i, record := range records {
		ids[i] = record.DeletedByID
	}
	authorOf, err := models.Authors(r, ids)
	if err != nil {
		return web.Fail(err)
	}

	items := make([]item, len(records))
	for i, record := range records {
		items[i] = item{
			TrashedItem: record,
			DeletedBy:   authorOf(record.DeletedByID),
			ExpiresAt:   record.CreatedAt.AddDate(0, 0, models.TrashDays),
		}
	}

	return web.JSON(items)
}

func Restore(r *web.Request) *web.Response {
	workspace, trash, err := trashOf(r)
	if err != nil {
		return web.Fail(err)
	}

	var restored models.TrashedItem
	var files []models.Attachment
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		restored, err = trash.FromRoute(r.WithContext(ctx), "item")
		if err != nil {
			return err
		}
		// The tab that restores it refetches everything.
		files, err = restored.Restore(broadcast.ToOthers(ctx), r.User[models.User]())

		return err
	})
	var active *models.ActiveSprintError
	if errors.As(err, &active) || errors.Is(err, models.ErrNotRestorable) || errors.Is(err, models.ErrNoStatus) {
		return web.Abortf(http.StatusConflict, "%s", err.Error())
	}
	if err != nil {
		return web.Fail(err)
	}
	models.DeleteAttachmentFiles(r, files)

	return web.JSON(restored)
}

// Destroy deletes it for good.
func Destroy(r *web.Request) *web.Response {
	workspace, trash, err := trashOf(r)
	if err != nil {
		return web.Fail(err)
	}

	var files []models.Attachment
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		record, err := trash.FromRoute(r.WithContext(ctx), "item")
		if err != nil {
			return err
		}
		files, err = models.TrashedFiles(ctx, "trashed_items.id = ?", record.ID)
		if err != nil {
			return err
		}

		return model.Delete(ctx, &record)
	})
	if err != nil {
		return web.Fail(err)
	}
	models.DeleteAttachmentFiles(r, files)

	return web.NoContent()
}

func trashOf(r *web.Request) (models.Workspace, *model.Builder[models.TrashedItem], error) {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return workspace, nil, err
	}

	user := r.User[models.User]()
	role, err := workspace.RoleOf(r, user.ID)

	return workspace, workspace.TrashOf(user, role), err
}
