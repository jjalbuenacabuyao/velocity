package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addColorAndIsFreeToScrumTasks(ctx context.Context) error {
	return schema.Alter(ctx, "scrum_tasks", func(table *schema.Blueprint) {
		table.String("color").Default("blue")
		table.Boolean("is_free").Default(false)
	})
}
