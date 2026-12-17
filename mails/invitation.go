package mails

import (
	"time"

	"go.laravel.com/mail"
)

// Invitation asks someone to join a workspace, or one of its teams. It holds
// plain values so that models can send it.
type Invitation struct {
	Token         string
	InviterName   string
	WorkspaceName string
	TeamName      string
	Role          string
	ExpiresAt     time.Time
}

func (m Invitation) Build() mail.Message {
	subject := m.InviterName + " invited you to join " + m.WorkspaceName
	if m.TeamName != "" {
		subject = m.InviterName + " invited you to join the " + m.TeamName + " team in " + m.WorkspaceName
	}

	return mail.Message{
		Subject: subject,
		View:    "mails.invitation",
		Data:    m,
	}
}
