package mails

import (
	"fmt"
	"strings"
	"unicode"

	"go.laravel.com/mail"
)

// UnreadNotifications is what someone hasn't read in the app of a workspace. It
// holds plain values so that models can send it.
type UnreadNotifications struct {
	WorkspaceName string
	Threads       []NotificationThread
	// Count includes the ones left out of Threads, which Left counts.
	Count int
	Left  int
	// SettingsPath is where to turn these emails off.
	SettingsPath string
}

// NotificationThread is the notifications about one issue or sprint.
type NotificationThread struct {
	Title    string
	Path     string
	Messages []string
}

func (m UnreadNotifications) Build() mail.Message {
	subject := fmt.Sprintf("%d unread notifications in %s", m.Count, m.WorkspaceName)
	if len(m.Threads) == 1 && m.Left == 0 {
		thread := m.Threads[0]
		subject = fmt.Sprintf("%s: %d updates", thread.Title, m.Count)
		if m.Count == 1 {
			subject = thread.Title + ": " + thread.Messages[0]
		}
	}

	return mail.Message{
		Subject: oneLine(subject),
		View:    "mails.unread-notifications",
		Data:    m,
	}
}

// oneLine takes out the line breaks that a title may have, and a subject can't.
func oneLine(text string) string {
	return strings.Join(strings.FieldsFunc(text, func(r rune) bool {
		return unicode.IsSpace(r) || unicode.IsControl(r)
	}), " ")
}
