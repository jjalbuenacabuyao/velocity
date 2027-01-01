package jobs

import (
	"context"

	"go.laravel.com/queue"

	"app/models"
)

// EmailInbox emails someone what they haven't read in a workspace.
type EmailInbox struct {
	Inbox models.Inbox
}

func (j EmailInbox) Handle(ctx context.Context) error {
	return j.Inbox.Email(ctx)
}

// QueueNotificationEmails queues an email to everyone who is due one. One that
// is queued twice goes out once, as the first marks what it takes.
func QueueNotificationEmails(ctx context.Context) error {
	inboxes, err := models.InboxesToEmail(ctx)
	if err != nil || len(inboxes) == 0 {
		return err
	}

	emails := make([]EmailInbox, len(inboxes))
	for i, inbox := range inboxes {
		emails[i] = EmailInbox{Inbox: inbox}
	}
	_, err = queue.Bulk(ctx, emails)

	return err
}
