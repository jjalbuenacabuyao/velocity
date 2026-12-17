package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createAttachmentsTable(ctx context.Context) error {
	return schema.Create(ctx, "attachments", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("issue_id").Constrained().CascadeOnDelete()
		// Set for a file on a comment rather than on the issue itself.
		table.ForeignUUID("comment_id").Nullable().References("comments").CascadeOnDelete()
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.String("file_name")
		table.String("mime_type")
		table.BigInteger("size")
		// How much of the file has arrived.
		table.BigInteger("received")
		// Null until the file is put on the issue or on a comment.
		table.Timestamp("attached_at").Nullable()
		table.Timestamps()

		table.Index("issue_id")
		table.Index("comment_id")
	})
}
