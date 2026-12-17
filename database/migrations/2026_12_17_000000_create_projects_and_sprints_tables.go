package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createProjectsAndSprintsTables(ctx context.Context) error {
	err := schema.Create(ctx, "projects", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("team_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("priority_level_id").Nullable().References("priority_levels").NullOnDelete()
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.String("name")
		table.Text("description")
		table.Timestamp("start_date").Nullable()
		table.Timestamp("due_date").Nullable()
		table.Timestamps()

		table.Index("workspace_id")
		table.Index("team_id")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "sprints", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("team_id").Constrained().CascadeOnDelete()
		// Nothing on delete: a status that sprints are in can't be deleted.
		table.ForeignUUID("sprint_status_id").Nullable().References("sprint_statuses")
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.String("title")
		table.Text("description")
		table.Timestamp("start_date").Nullable()
		table.Timestamp("end_date").Nullable()
		table.Integer("capacity").Nullable()
		table.Timestamps()

		table.Index("team_id")
		table.Index("sprint_status_id")
	})
	if err != nil {
		return err
	}

	return schema.Alter(ctx, "issues", func(table *schema.Blueprint) {
		table.Foreign("project_id").References("projects").NullOnDelete()
		table.Foreign("sprint_id").References("sprints").NullOnDelete()
		table.Index("project_id")
		table.Index("sprint_id")
	})
}
