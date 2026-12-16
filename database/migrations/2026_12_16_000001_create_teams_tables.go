package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createTeamsTables(ctx context.Context) error {
	err := schema.Create(ctx, "teams", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.String("team_code")
		table.Text("description")
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.Timestamps()

		table.Index("workspace_id")
	})
	if err != nil {
		return err
	}

	return schema.Create(ctx, "team_user", func(table *schema.Blueprint) {
		table.ForeignUUID("team_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("user_id").Constrained().CascadeOnDelete()
		table.String("role").Default("member")
		table.Timestamp("created_at").Nullable()

		table.Primary("team_id", "user_id")
		table.Index("user_id")
	})
}
