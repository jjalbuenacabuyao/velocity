package passwordresets

import (
	"net/http"
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/hash"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type NewPassword struct {
	Token                string `json:"token"`
	Email                string `json:"email" transform:"lowercase"`
	Password             string `json:"password"`
	PasswordConfirmation string `json:"password_confirmation"`
}

func (f *NewPassword) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Token, rule.Required),
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}

// Show tells whether a reset link still works, without using it up.
func Show(r *web.Request) *web.Response {
	email := strings.ToLower(r.URL.Query().Get("email"))

	user, err := auth.ValidateResetToken[models.User](r, email, r.PathValue("token"))
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		return web.Abort(http.StatusNotFound)
	}

	return web.NoContent()
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[NewPassword]()
	if err != nil {
		return web.Fail(err)
	}

	if _, err := auth.ResetPassword[models.User](r, form.Email, form.Token, form.Password); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
