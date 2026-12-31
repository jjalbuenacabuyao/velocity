package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addIsAllDayToScrumTasks(ctx context.Context) error {
	return schema.Alter(ctx, "scrum_tasks", func(table *schema.Blueprint) {
		table.Boolean("is_all_day").Default(false)
	})
}
