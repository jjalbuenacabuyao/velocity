package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createWorkspacesTables(ctx context.Context) error {
	err := schema.Create(ctx, "workspaces", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.String("name")
		table.Text("description")
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.Timestamps()
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "workspace_user", func(table *schema.Blueprint) {
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("user_id").Constrained().CascadeOnDelete()
		table.String("role").Default("member")
		table.Timestamp("created_at").Nullable()

		table.Primary("workspace_id", "user_id")
		table.Index("user_id")
	})
	if err != nil {
		return err
	}

	err = createSettingsTable(ctx, "statuses", func(table *schema.Blueprint) {
		table.String("sort_order")
		table.Integer("status_type")
	})
	if err != nil {
		return err
	}

	err = createSettingsTable(ctx, "sprint_statuses", func(table *schema.Blueprint) {
		table.String("sort_order")
		table.Integer("sprint_status_type")
	})
	if err != nil {
		return err
	}

	err = createSettingsTable(ctx, "priority_levels", func(table *schema.Blueprint) {
		table.String("sort_order")
		table.String("icon")
	})
	if err != nil {
		return err
	}

	return createSettingsTable(ctx, "tags", func(*schema.Blueprint) {})
}

// createSettingsTable creates a table of named, coloured records that belong to
// a workspace and are deleted with it.
func createSettingsTable(ctx context.Context, name string, columns func(*schema.Blueprint)) error {
	return schema.Create(ctx, name, func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.String("color")
		columns(table)
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.Timestamps()

		table.Index("workspace_id")
	})
}
