package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createAutomationsTables(ctx context.Context) error {
	err := schema.Create(ctx, "automations", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("team_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("actor_id").Nullable().References("users").NullOnDelete()
		table.String("name")
		table.Boolean("enabled").Default(true)
		table.String("trigger_type")
		table.JSONB("trigger")
		table.JSONB("steps")
		table.Timestamp("next_run_at").Nullable()
		table.Timestamps()

		table.Index("workspace_id")
		table.Index("team_id", "trigger_type", "enabled")
		table.Index("next_run_at")
		table.Index("actor_id")
	})
	if err != nil {
		return err
	}

	return schema.Create(ctx, "automation_runs", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("automation_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("issue_id").Nullable().Constrained().NullOnDelete()
		table.String("source")
		table.String("status")
		table.Text("error")
		table.JSONB("trigger")
		table.JSONB("steps")
		table.JSONB("results")
		table.Timestamp("started_at")
		table.Timestamp("finished_at")
		table.Timestamps()

		table.Index("automation_id", "started_at")
		table.Index("issue_id")
	})
}
