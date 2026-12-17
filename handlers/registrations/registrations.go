package registrations

import (
	"context"
	"net/http"
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type Registration struct {
	FirstName            string `json:"firstName"`
	LastName             string `json:"lastName"`
	Email                string `json:"email" transform:"lowercase"`
	Password             string `json:"password"`
	PasswordConfirmation string `json:"password_confirmation"`
	// Invitation is the token of an invitation to accept along with signing up.
	Invitation string `json:"invitation"`
}

func (f *Registration) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.FirstName, rule.Required, rule.Max(255)),
		rule.Field(&f.LastName, rule.Required, rule.Max(255)),
		rule.Field(&f.Email, rule.Required, rule.Email, rule.Max(255), model.Unique[models.User]()),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password, rule.Confirmed),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Registration]()
	if err != nil {
		return web.Fail(err)
	}

	hashed, err := hash.Make(r, form.Password)
	if err != nil {
		return web.Fail(err)
	}

	user := models.User{
		FirstName: form.FirstName,
		LastName:  form.LastName,
		Email:     form.Email,
		Password:  hashed,
	}

	if form.Invitation == "" {
		err = model.Create(r, &user)
	} else {
		err = createAndAccept(r, &user, form.Invitation)
	}
	if err != nil {
		return web.Fail(err)
	}

	if err := auth.Login(r, &user, true); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// createAndAccept creates the account and accepts the invitation as one step,
// so a link that has gone bad leaves no account behind.
func createAndAccept(ctx context.Context, user *models.User, token string) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		invitation, err := models.FindInvitation(ctx, token)
		if db.IsNotFound(err) {
			return web.Errorf(http.StatusNotFound, "This invitation is no longer valid")
		}
		if err != nil {
			return err
		}
		if !strings.EqualFold(user.Email, invitation.Email) {
			return web.Errorf(http.StatusUnprocessableEntity, "The email must be the one the invitation was sent to")
		}

		if err := model.Create(ctx, user); err != nil {
			return err
		}

		return invitation.Accept(ctx, user)
	})
}
