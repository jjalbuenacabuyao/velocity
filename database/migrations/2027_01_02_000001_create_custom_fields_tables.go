package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createCustomFieldsTables(ctx context.Context) error {
	err := schema.Create(ctx, "custom_fields", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.String("type")
		table.String("sort_order")
		table.Timestamps()

		table.Index("workspace_id")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "custom_field_options", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("custom_field_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.String("color")
		table.Integer("position")
		table.Timestamps()

		table.Index("custom_field_id")
	})
	if err != nil {
		return err
	}

	// A select's value is its option, so that it goes when the option does. The
	// other types keep theirs as text.
	return schema.Create(ctx, "custom_field_values", func(table *schema.Blueprint) {
		table.ForeignUUID("issue_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("custom_field_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("option_id").Nullable().References("custom_field_options").CascadeOnDelete()
		table.Text("value").Nullable()

		table.Primary("issue_id", "custom_field_id")
		table.Index("custom_field_id")
		table.Index("option_id")
		table.Check("custom_field_values_value_check", "(option_id is null) <> (value is null)")
	})
}
