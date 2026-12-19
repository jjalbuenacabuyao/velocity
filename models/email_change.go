package models

import (
	"context"
	"net/http"
	"time"
	"uuid"

	"go.laravel.com/cache"
	"go.laravel.com/db"
	"go.laravel.com/mail"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/mails"
)

const EmailChangeLifetime = 60 * time.Minute

// emailChange is a new address waiting to be confirmed. It is cached under the
// user, so a new request replaces the last one.
type emailChange struct {
	Email     string `json:"email"`
	TokenHash string `json:"tokenHash"`
}

func emailChangeKey(userID uuid.UUID) string {
	return "email_change:" + userID.String()
}

// RequestEmailChange sends a confirmation link to the new address and a notice
// to the current one. The user's email stays as it is until the link is
// confirmed.
func (u *User) RequestEmailChange(ctx context.Context, email string) error {
	token, hash, err := NewToken()
	if err != nil {
		return err
	}

	change := emailChange{Email: email, TokenHash: hash}
	if err := cache.Put(ctx, emailChangeKey(u.ID), change, EmailChangeLifetime); err != nil {
		return err
	}

	recipient := mail.Address{Name: u.MailAddress().Name, Email: email}
	err = mail.To(recipient).Queue(ctx, mails.ConfirmEmail{
		Token:   token,
		Minutes: int(EmailChangeLifetime.Minutes()),
	})
	if err != nil {
		return err
	}

	return mail.To(u).Queue(ctx, mails.EmailChangeRequested{NewEmail: email})
}

// PendingEmail returns the address the token would give the user, and whether
// the link still works.
func (u *User) PendingEmail(ctx context.Context, token string) (string, bool, error) {
	change, ok, err := cache.Get[emailChange](ctx, emailChangeKey(u.ID))
	if err != nil || !ok || change.TokenHash != HashToken(token) {
		return "", false, err
	}

	return change.Email, true, nil
}

// ConfirmEmail gives the user the address the token was sent to. The link
// works once.
func (u *User) ConfirmEmail(ctx context.Context, token string) error {
	email, ok, err := u.PendingEmail(ctx, token)
	if err != nil {
		return err
	}
	if !ok {
		return web.Errorf(http.StatusNotFound, "This link is no longer valid")
	}

	// Someone may have taken the address since the link was sent.
	err = model.Update(ctx, u, db.Values{"email": email})
	if db.IsUniqueViolation(err) {
		return web.Errorf(http.StatusUnprocessableEntity, "That email already has an account")
	}
	if err != nil {
		return err
	}

	return cache.Forget(ctx, emailChangeKey(u.ID))
}
