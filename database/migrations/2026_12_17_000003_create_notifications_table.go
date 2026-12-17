package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createNotificationsTable(ctx context.Context) error {
	return schema.Create(ctx, "notifications", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("recipient_id").References("users").CascadeOnDelete()
		table.ForeignUUID("issue_id").Constrained().CascadeOnDelete()
		// Who did it. Nobody once their account is deleted.
		table.ForeignUUID("actor_id").Nullable().References("users").NullOnDelete()
		table.String("type")
		table.Text("message")
		// Null until the recipient has read it.
		table.Timestamp("read_at").Nullable()
		table.Timestamps()

		table.Index("recipient_id", "workspace_id", "created_at")
		table.Index("issue_id")
		table.Index("actor_id")
	})
}
