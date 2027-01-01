package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/feature"
	"go.laravel.com/mail"
)

type User struct {
	ID            uuid.UUID `json:"id"`
	FirstName     string    `json:"firstName"`
	LastName      string    `json:"lastName"`
	Email         string    `json:"email"`
	Password      string    `json:"-"`
	RememberToken *string   `json:"-"`
	Thumbnail     *string   `json:"thumbnail"`
	CreatedAt     time.Time `json:"createdAt"`
	UpdatedAt     time.Time `json:"updatedAt"`

	// What only the user is shown, in Account: a user is listed to others too.
	EmailNotifications bool    `json:"-"`
	DueDateReminders   bool    `json:"-"`
	TimeZone           *string `json:"-"`

	Workspaces []Workspace `json:"-" model:"belongs_to_many,table=workspace_user"`
	Teams      []Team      `json:"-" model:"belongs_to_many,table=team_user"`
}

// Account is the user as they see themselves, with the settings that nobody
// else is shown.
type Account struct {
	*User
	EmailNotifications bool    `json:"emailNotifications"`
	DueDateReminders   bool    `json:"dueDateReminders"`
	TimeZone           *string `json:"timeZone"`
}

func (u *User) Account() Account {
	return Account{
		User:               u,
		EmailNotifications: u.EmailNotifications,
		DueDateReminders:   u.DueDateReminders,
		TimeZone:           u.TimeZone,
	}
}

func (u User) AuthIdentifier() string {
	return u.ID.String()
}

func (u User) AuthPassword() string {
	return u.Password
}

func (u User) AuthRememberToken() string {
	if u.RememberToken == nil {
		return ""
	}

	return *u.RememberToken
}

func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.FirstName + " " + u.LastName, Email: u.Email}
}

func (u *User) FeatureScope() string {
	return feature.KeyOf("User", u.ID)
}

func (u *User) ThumbnailFile() string {
	return "avatars/" + u.ID.String() + ".jpg"
}

func CurrentUser(ctx context.Context) *User {
	return auth.User[User](ctx)
}
