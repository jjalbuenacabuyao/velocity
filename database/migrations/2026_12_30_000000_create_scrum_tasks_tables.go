package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createScrumTasksTables(ctx context.Context) error {
	err := schema.Create(ctx, "scrum_tasks", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("user_id").Constrained().CascadeOnDelete()
		table.String("title")
		table.Text("description")
		table.Timestamp("starts_at")
		table.Timestamp("ends_at")
		table.Boolean("is_done").Default(false)
		table.Timestamps()

		table.Index("workspace_id", "user_id", "starts_at")
		table.Index("user_id")
		table.Check("scrum_tasks_ends_at_check", "ends_at > starts_at")
	})
	if err != nil {
		return err
	}

	return schema.Create(ctx, "issue_scrum_task", func(table *schema.Blueprint) {
		table.ForeignUUID("scrum_task_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("issue_id").Constrained().CascadeOnDelete()

		table.Primary("scrum_task_id", "issue_id")
		table.Index("issue_id")
	})
}
