package models

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"time"
	"uuid"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/mail"
	"go.laravel.com/model"

	"app/mails"
)

const (
	// emailDelay leaves time to read a notification in the app, and gathers the
	// ones that follow it into the same email.
	emailDelay = 10 * time.Minute
	// emailLimit keeps a change to hundreds of issues from filling an email.
	emailLimit = 30
)

// Inbox is the notifications someone has in a workspace.
type Inbox struct {
	RecipientID uuid.UUID
	WorkspaceID uuid.UUID
}

// InboxesToEmail is every inbox with a notification that has gone unread for
// long enough, and that no email has gone out about.
func InboxesToEmail(ctx context.Context) ([]Inbox, error) {
	return db.Select[Inbox](ctx, `select recipient_id, workspace_id from notifications
		where read_at is null and emailed_at is null
		group by recipient_id, workspace_id
		having min(created_at) <= ?`, date.Now(ctx).UTC().Add(-emailDelay))
}

// Email sends the recipient what they haven't read, once. It marks the
// notifications before anything can go wrong, so that an email that can't be
// sent fails once and not every minute.
func (i Inbox) Email(ctx context.Context) error {
	// Even if none of it is sent: turning emails on later, or being let back into
	// a team, shouldn't bring up what was skipped.
	ids, err := db.Select[uuid.UUID](ctx, `update notifications set emailed_at = ?
		where recipient_id = ? and workspace_id = ? and read_at is null and emailed_at is null
		returning id`, date.Now(ctx).UTC(), i.RecipientID, i.WorkspaceID)
	if err != nil || len(ids) == 0 {
		return err
	}

	recipient, err := model.Query[User]().WhereEq("id", i.RecipientID).First(ctx)
	if err != nil || !recipient.EmailNotifications {
		return err
	}
	workspace, err := model.Query[Workspace]().WhereEq("id", i.WorkspaceID).First(ctx)
	if err != nil {
		return err
	}
	role, err := workspace.RoleOf(ctx, recipient.ID)
	if err != nil || role == "" {
		return err
	}
	visibility, err := workspace.VisibilityFor(ctx, &recipient, role)
	if err != nil {
		return err
	}

	records, err := workspace.NotificationsFor(&recipient, visibility).
		WhereIn("id", ids).
		OrderBy("created_at").
		OrderBy("id").
		Get(ctx)
	if err != nil || len(records) == 0 {
		return err
	}
	shown, err := DescribeNotifications(ctx, records[:min(len(records), emailLimit)])
	if err != nil {
		return err
	}

	return mail.To(recipient).Queue(ctx, mails.UnreadNotifications{
		WorkspaceName: workspace.Name,
		Threads:       notificationThreads(shown),
		Count:         len(records),
		Left:          len(records) - len(shown),
		SettingsPath:  fmt.Sprintf("/workspaces/%s/account", workspace.ID),
	})
}

// notificationThreads groups notifications by what they are about, in the order
// that each thing first comes up.
func notificationThreads(notifications []NotificationDetails) []mails.NotificationThread {
	var threads []mails.NotificationThread
	for _, notification := range notifications {
		thread := notification.thread()
		at := slices.IndexFunc(threads, func(t mails.NotificationThread) bool { return t.Path == thread.Path })
		if at < 0 {
			threads = append(threads, thread)
			continue
		}
		threads[at].Messages = append(threads[at].Messages, thread.Messages...)
	}

	return threads
}

// thread is the notification as an email puts it, under the title of its issue
// or sprint, which the message then needn't repeat.
func (n NotificationDetails) thread() mails.NotificationThread {
	teams := fmt.Sprintf("/workspaces/%s/teams/", n.WorkspaceID)
	if n.Issue != nil {
		message := strings.TrimPrefix(n.Message, n.Issue.IssueKey+": ")
		if assigned, ok := strings.CutPrefix(message, n.Issue.IssueKey+" was assigned"); ok {
			message = "Assigned" + assigned
		}

		return mails.NotificationThread{
			Title:    n.Issue.IssueKey + " " + n.Issue.Title,
			Path:     fmt.Sprintf("%s%s/issues/%s", teams, n.Issue.TeamID, n.Issue.ID),
			Messages: []string{message},
		}
	}

	return mails.NotificationThread{
		Title:    n.Sprint.Title,
		Path:     fmt.Sprintf("%s%s/sprints/%s", teams, n.Sprint.TeamID, n.Sprint.ID),
		Messages: []string{strings.TrimPrefix(n.Message, n.Sprint.Title+": ")},
	}
}
