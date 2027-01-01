package migrations

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/schema"
)

// addNotificationEmails adds what people choose to be told of, and keeps track
// of what they have been. The notifications there are by now count as emailed,
// so that turning this on sends nothing about the past.
func addNotificationEmails(ctx context.Context) error {
	err := schema.Alter(ctx, "users", func(table *schema.Blueprint) {
		table.Boolean("email_notifications").Default(true)
		table.Boolean("due_date_reminders").Default(true)
		table.String("time_zone").Nullable()
		table.Date("reminded_on").Nullable()
	})
	if err != nil {
		return err
	}

	err = schema.Alter(ctx, "notifications", func(table *schema.Blueprint) {
		table.Timestamp("emailed_at").Nullable()
	})
	if err != nil {
		return err
	}

	for _, statement := range []string{
		`update notifications set emailed_at = now() at time zone 'utc'`,
		`create index notifications_not_emailed_index on notifications (recipient_id, workspace_id, created_at)
			where read_at is null and emailed_at is null`,
	} {
		if _, err := db.Exec(ctx, statement); err != nil {
			return err
		}
	}

	return nil
}
