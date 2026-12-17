package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createPagesTable(ctx context.Context) error {
	return schema.Create(ctx, "pages", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		// A page without a team belongs to the whole workspace.
		table.ForeignUUID("team_id").Nullable().References("teams").CascadeOnDelete()
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.ForeignUUID("updated_by_id").Nullable().References("users").NullOnDelete()
		table.String("title")
		table.Text("content")
		table.Timestamps()

		table.Index("workspace_id")
		table.Index("team_id")
	})
}
