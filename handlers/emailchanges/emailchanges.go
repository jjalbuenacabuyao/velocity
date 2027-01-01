package emailchanges

import (
	"context"
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type NewEmail struct {
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
}

func (f *NewEmail) Rules(r *web.Request) (validation.Rules, error) {
	user := r.User[models.User]()
	different := rule.Func(func(_ context.Context, field validation.Field) error {
		if field.String() == user.Email {
			return field.Fail("That is already your email.")
		}

		return nil
	})

	return validation.For(f,
		rule.Field(&f.Email,
			rule.Required,
			rule.Email,
			rule.Max(255),
			different,
			model.Unique[models.User]().Ignore(user),
		),
		rule.Field(&f.Password, rule.Required, auth.CurrentPassword),
	), nil
}

type Pending struct {
	Email string `json:"email"`
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[NewEmail]()
	if err != nil {
		return web.Fail(err)
	}

	if err := r.User[models.User]().RequestEmailChange(r, form.Email); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

func Show(r *web.Request) *web.Response {
	email, ok, err := r.User[models.User]().PendingEmail(r, r.PathValue("token"))
	if err != nil {
		return web.Fail(err)
	}
	if !ok {
		return web.Abort(http.StatusNotFound)
	}

	return web.JSON(Pending{Email: email})
}

func Update(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if err := user.ConfirmEmail(r, r.PathValue("token")); err != nil {
		return web.Fail(err)
	}

	return web.JSON(user.Account())
}
