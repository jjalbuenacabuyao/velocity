package migrations

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/schema"
)

func createInvitationsTable(ctx context.Context) error {
	err := schema.Create(ctx, "invitations", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		// An invitation without a team is to the workspace itself.
		table.ForeignUUID("team_id").Nullable().References("teams").CascadeOnDelete()
		table.ForeignUUID("invited_by_id").References("users").CascadeOnDelete()
		table.String("email")
		// A workspace role, or a team role when there is a team.
		table.String("role")
		table.String("token_hash").Unique()
		table.Timestamp("expires_at")
		table.Timestamps()

		table.Index("workspace_id")
		table.Index("team_id")
	})
	if err != nil {
		return err
	}

	// One pending invitation for an address in each place, which a plain unique
	// index can't say while team_id may be null.
	_, err = db.Exec(ctx, `create unique index invitations_workspace_email_unique
		on invitations (workspace_id, email) where team_id is null`)
	if err != nil {
		return err
	}

	_, err = db.Exec(ctx, `create unique index invitations_team_email_unique
		on invitations (team_id, email) where team_id is not null`)

	return err
}
