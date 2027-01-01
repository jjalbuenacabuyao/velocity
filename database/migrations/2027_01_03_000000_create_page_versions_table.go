package migrations

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/schema"
)

// createPageVersionsTable also keeps the pages there are as their own first
// version, so that the next edit to one can be undone.
func createPageVersionsTable(ctx context.Context) error {
	err := schema.Alter(ctx, "pages", func(table *schema.Blueprint) {
		table.String("editable_by").Default("everyone")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "page_versions", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("page_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.String("title")
		table.Text("content")
		table.Timestamp("restored_from").Nullable()
		table.Timestamps()

		table.Index("page_id", "created_at")
		table.Index("created_by_id")
	})
	if err != nil {
		return err
	}

	_, err = db.Exec(ctx, `insert into page_versions (id, page_id, created_by_id, title, content, created_at, updated_at)
		select gen_random_uuid(), id, coalesce(updated_by_id, created_by_id), title, content, updated_at, updated_at from pages`)

	return err
}
