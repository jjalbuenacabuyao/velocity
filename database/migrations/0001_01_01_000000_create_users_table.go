package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createUsersTable(ctx context.Context) error {
	err := schema.Create(ctx, "users", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.String("first_name")
		table.String("last_name")
		table.String("email").Unique()
		table.String("password")
		table.RememberToken()
		table.Text("thumbnail").Nullable()
		table.Timestamps()
	})
	if err != nil {
		return err
	}

	return createSessionsTable(ctx)
}

// Written out because session.CreateTable makes user_id a bigint, which cannot
// hold our UUIDs.
func createSessionsTable(ctx context.Context) error {
	return schema.Create(ctx, "sessions", func(table *schema.Blueprint) {
		table.String("id").Primary()
		table.UUID("user_id").Nullable().Index()
		table.String("ip_address").Length(45).Nullable()
		table.Text("user_agent").Nullable()
		table.LongText("payload")
		table.Timestamp("last_activity").Index()
	})
}
