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
	FirstName          validation.Sometimes[string] `json:"firstName"`
	LastName           validation.Sometimes[string] `json:"lastName"`
	EmailNotifications validation.Sometimes[bool]   `json:"emailNotifications"`
	DueDateReminders   validation.Sometimes[bool]   `json:"dueDateReminders"`
	TimeZone           validation.Sometimes[string] `json:"timeZone"`
}

func (f *UpdateUser) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.FirstName, rule.Required, rule.Max(255)),
		rule.Field(&f.LastName, rule.Required, rule.Max(255)),
		rule.Field(&f.TimeZone, rule.Required, rule.Max(255), rule.Timezone),
	)
}

func Show(r *web.Request) *web.Response {
	return web.JSON(r.User[models.User]().Account())
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateUser]()
	if err != nil {
		return web.Fail(err)
	}

	values := db.Values{}
	if name, sent := form.FirstName.Get(); sent {
		values["first_name"] = name
	}
	if name, sent := form.LastName.Get(); sent {
		values["last_name"] = name
	}
	if on, sent := form.EmailNotifications.Get(); sent {
		values["email_notifications"] = on
	}
	if on, sent := form.DueDateReminders.Get(); sent {
		values["due_date_reminders"] = on
	}
	if zone, sent := form.TimeZone.Get(); sent {
		values["time_zone"] = zone
	}

	user := r.User[models.User]()
	if len(values) > 0 {
		if err := model.Update(r, user, values); err != nil {
			return web.Fail(err)
		}
	}

	return web.JSON(user.Account())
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
