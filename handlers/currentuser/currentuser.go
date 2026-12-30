package currentuser

import (
	"context"
	"errors"
	"log/slog"
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/feature"
	"go.laravel.com/model"
	"go.laravel.com/storage"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/features"
	"app/models"
)

type UpdateUser struct {
	FirstName string `json:"firstName"`
	LastName  string `json:"lastName"`
}

func (f *UpdateUser) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.FirstName, rule.Required, rule.Max(255)),
		rule.Field(&f.LastName, rule.Required, rule.Max(255)),
	)
}

func Show(r *web.Request) *web.Response {
	return web.JSON(r.User[models.User]())
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateUser]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	err = model.Update(r, user, db.Values{
		"first_name": form.FirstName,
		"last_name":  form.LastName,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(user)
}

func Destroy(r *web.Request) *web.Response {
	user := r.User[models.User]()
	picture := user.ThumbnailFile()

	var files []models.Attachment
	err := db.Transaction(r, func(ctx context.Context) error {
		var err error
		files, err = models.DeleteAccount(ctx, user)
		if err != nil {
			return err
		}

		return feature.For(user).Forget(ctx, features.Assistant)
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
