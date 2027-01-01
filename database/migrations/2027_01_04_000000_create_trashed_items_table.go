package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createTrashedItemsTable(ctx context.Context) error {
	err := schema.Create(ctx, "trashed_items", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("team_id").Nullable().Constrained().CascadeOnDelete()
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.ForeignUUID("deleted_by_id").Nullable().References("users").NullOnDelete()
		table.String("type")
		table.String("title")
		table.String("issue_key").Nullable()
		table.Boolean("is_draft").Default(false)
		table.JSONB("snapshot")
		table.Timestamps()

		table.Index("workspace_id", "created_at")
		table.Index("team_id")
		table.Index("created_at")
	})
	if err != nil {
		return err
	}

	return schema.Alter(ctx, "issues", func(table *schema.Blueprint) {
		table.ForeignUUID("duplicate_of_id").Nullable().References("issues").NullOnDelete()

		table.Index("duplicate_of_id")
	})
}
