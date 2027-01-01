package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addPersonalToAutomations(ctx context.Context) error {
	return schema.Alter(ctx, "automations", func(table *schema.Blueprint) {
		table.Boolean("personal").Default(false)
	})
}
