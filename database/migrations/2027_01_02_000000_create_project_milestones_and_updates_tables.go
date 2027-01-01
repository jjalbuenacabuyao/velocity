package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createProjectMilestonesAndUpdatesTables(ctx context.Context) error {
	err := schema.Create(ctx, "project_milestones", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("project_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.Timestamp("due_date").Nullable()
		table.Timestamps()

		table.Index("project_id")
	})
	if err != nil {
		return err
	}

	err = schema.Alter(ctx, "issues", func(table *schema.Blueprint) {
		table.ForeignUUID("milestone_id").Nullable().References("project_milestones").NullOnDelete()

		table.Index("milestone_id")
	})
	if err != nil {
		return err
	}

	return schema.Create(ctx, "project_updates", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("project_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.String("health")
		table.Text("content")
		table.Timestamps()

		table.Index("project_id", "created_at")
		table.Index("created_by_id")
	})
}
