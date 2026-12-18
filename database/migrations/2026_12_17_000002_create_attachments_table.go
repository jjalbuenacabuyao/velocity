package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createAttachmentsTable(ctx context.Context) error {
	return schema.Create(ctx, "attachments", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("issue_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("comment_id").Nullable().References("comments").CascadeOnDelete()
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.String("file_name")
		table.String("mime_type")
		table.BigInteger("size")
		table.BigInteger("received")
		table.Timestamp("attached_at").Nullable()
		table.Timestamps()

		table.Index("issue_id")
		table.Index("comment_id")
	})
}
