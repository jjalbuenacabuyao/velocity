// Package currentuser handles the signed-in user's own account.
package currentuser

import (
	"context"
	"errors"
	"log/slog"
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/storage"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	return web.JSON(r.User[models.User]())
}

// Destroy deletes the caller's account and signs them out.
func Destroy(r *web.Request) *web.Response {
	user := r.User[models.User]()
	picture := user.ThumbnailFile()

	var files []models.Attachment
	err := db.Transaction(r, func(ctx context.Context) error {
		var err error
		files, err = models.DeleteAccount(ctx, user)

		return err
	})
	if sole, ok := errors.AsType[*models.SoleAdminError](err); ok {
		return web.Abortf(http.StatusBadRequest, "%s", sole.Error())
	}
	if err != nil {
		return web.Fail(err)
	}

	models.DeleteAttachmentFiles(r, files)
	if err := storage.From(r).Delete(context.WithoutCancel(r), picture); err != nil {
		slog.ErrorContext(r, "Profile picture was not removed", "file", picture, "error", err)
	}

	if err := auth.Logout(r); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
