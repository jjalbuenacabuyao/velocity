package migrations

import (
	"context"

	"go.laravel.com/schema"
)

// addSprintToAutomationRuns lets a run act on the sprint that set it off.
func addSprintToAutomationRuns(ctx context.Context) error {
	return schema.Alter(ctx, "automation_runs", func(table *schema.Blueprint) {
		table.ForeignUUID("sprint_id").Nullable().Constrained().NullOnDelete()
		table.Index("sprint_id")
	})
}
