package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createScrumSeriesTables(ctx context.Context) error {
	err := schema.Create(ctx, "scrum_series", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("user_id").Constrained().CascadeOnDelete()
		table.String("title")
		table.Text("description")
		table.String("color")
		table.Boolean("is_free")
		table.Boolean("is_all_day")
		table.Date("starts_on")
		table.Integer("start_minute")
		table.Integer("minutes")
		table.String("time_zone")
		table.JSONB("weekdays")
		table.Integer("weeks")
		table.Date("ends_on").Nullable()
		table.Timestamps()

		table.Index("workspace_id", "user_id")
		table.Index("user_id")
		table.Check("scrum_series_ends_on_check", "ends_on >= starts_on")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "issue_scrum_series", func(table *schema.Blueprint) {
		table.ForeignUUID("scrum_series_id").References("scrum_series").CascadeOnDelete()
		table.ForeignUUID("issue_id").Constrained().CascadeOnDelete()

		table.Primary("scrum_series_id", "issue_id")
		table.Index("issue_id")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "scrum_series_skips", func(table *schema.Blueprint) {
		table.ForeignUUID("series_id").References("scrum_series").CascadeOnDelete()
		table.Date("date")

		table.Primary("series_id", "date")
	})
	if err != nil {
		return err
	}

	return schema.Alter(ctx, "scrum_tasks", func(table *schema.Blueprint) {
		table.ForeignUUID("series_id").Nullable().References("scrum_series").NullOnDelete()
		table.Date("occurs_on").Nullable()
		table.Boolean("is_done").Nullable().Default(false).Change()

		table.Index("series_id", "occurs_on")
	})
}
