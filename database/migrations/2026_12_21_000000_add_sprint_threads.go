package migrations

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/schema"
)

// addSprintThreads lets comments, files, history and notifications belong to a
// sprint as well as to an issue.
func addSprintThreads(ctx context.Context) error {
	for _, name := range []string{"activities", "comments", "attachments", "notifications"} {
		err := schema.Alter(ctx, name, func(table *schema.Blueprint) {
			table.UUID("issue_id").Nullable().Change()
			table.ForeignUUID("sprint_id").Nullable().Constrained().CascadeOnDelete()
			table.Index("sprint_id", "created_at")
			table.Check(name+"_thread_check", "(issue_id is null) <> (sprint_id is null)")

			// Not a foreign key: an entry about a deleted issue must stay tied to
			// it, so that whoever couldn't see the issue still can't read it.
			if name == "activities" || name == "notifications" {
				table.UUID("related_issue_id").Nullable()
			}
		})
		if err != nil {
			return err
		}
	}

	err := schema.Create(ctx, "sprint_subscribers", func(table *schema.Blueprint) {
		table.ForeignUUID("sprint_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("user_id").Constrained().CascadeOnDelete()
		table.Timestamp("created_at").Nullable()

		table.Primary("sprint_id", "user_id")
		table.Index("user_id")
	})
	if err != nil {
		return err
	}

	// 11 is ActivityCreated.
	_, err = db.Exec(ctx, `insert into activities (id, sprint_id, created_by_id, activity_field, message, created_at, updated_at)
		select gen_random_uuid(), id, created_by_id, 11, 'created this sprint', created_at, created_at from sprints`)

	return err
}
