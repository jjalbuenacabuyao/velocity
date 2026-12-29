package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createFavoritesTable(ctx context.Context) error {
	return schema.Create(ctx, "favorites", func(table *schema.Blueprint) {
		table.ForeignUUID("user_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		for _, item := range []string{"issue_id", "page_id", "project_id", "sprint_id", "team_id"} {
			table.ForeignUUID(item).Nullable().Constrained().CascadeOnDelete()
			table.Unique(item, "user_id")
		}
		table.Timestamp("created_at")

		table.Index("user_id", "workspace_id")
		table.Index("workspace_id")
		table.Check("favorites_item_check", "num_nonnulls(issue_id, page_id, project_id, sprint_id, team_id) = 1")
	})
}
