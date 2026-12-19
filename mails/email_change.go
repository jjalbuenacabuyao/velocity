package mails

import "go.laravel.com/mail"

// ConfirmEmail asks whoever holds an address to confirm it as an account's new
// one.
type ConfirmEmail struct {
	Token   string
	Minutes int
}

func (m ConfirmEmail) Build() mail.Message {
	return mail.Message{
		Subject: "Confirm your new email address",
		View:    "mails.confirm-email",
		Data:    m,
	}
}

// EmailChangeRequested tells the current address that a change was asked for.
type EmailChangeRequested struct {
	NewEmail string
}

func (m EmailChangeRequested) Build() mail.Message {
	return mail.Message{
		Subject: "Your email address is being changed",
		View:    "mails.email-change-requested",
		Data:    m,
	}
}
