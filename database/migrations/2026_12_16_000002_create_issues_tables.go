package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createIssuesTables(ctx context.Context) error {
	err := schema.Create(ctx, "issues", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("team_id").Constrained().CascadeOnDelete()
		// Nothing on delete: a status that issues are in can't be deleted.
		table.ForeignUUID("status_id").References("statuses")
		table.ForeignUUID("priority_level_id").Nullable().References("priority_levels").NullOnDelete()
		table.ForeignUUID("assignee_id").Nullable().References("users").NullOnDelete()
		table.UUID("parent_issue_id").Nullable()
		// Projects and sprints aren't on this server yet, so these refer to
		// nothing and are always empty.
		table.UUID("project_id").Nullable()
		table.UUID("sprint_id").Nullable()
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.String("title")
		table.Text("description")
		table.String("issue_key")
		table.Timestamp("start_date").Nullable()
		table.Timestamp("due_date").Nullable()
		table.Integer("story_points").Nullable()
		table.Integer("done_percentage").Default(0)
		table.String("sort_order")
		table.Timestamps()

		table.Unique("workspace_id", "issue_key")
		table.Index("team_id", "parent_issue_id")
		table.Index("workspace_id", "assignee_id")
		table.Index("parent_issue_id")
		table.Index("status_id")
		table.Check("issues_done_percentage_check", "done_percentage between 0 and 100")
	})
	if err != nil {
		return err
	}

	// A key to the table itself has to wait until the table has its own.
	err = schema.Alter(ctx, "issues", func(table *schema.Blueprint) {
		table.Foreign("parent_issue_id").References("issues").NullOnDelete()
	})
	if err != nil {
		return err
	}

	// Keys are numbered per team code, not per team: two teams may share one.
	err = schema.Create(ctx, "issue_key_counters", func(table *schema.Blueprint) {
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.String("team_code")
		table.BigInteger("last_value")

		table.Primary("workspace_id", "team_code")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "issue_tag", func(table *schema.Blueprint) {
		table.ForeignUUID("issue_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("tag_id").Constrained().CascadeOnDelete()

		table.Primary("issue_id", "tag_id")
		table.Index("tag_id")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "issue_blocker", func(table *schema.Blueprint) {
		table.ForeignUUID("issue_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("blocked_by_issue_id").References("issues").CascadeOnDelete()

		table.Primary("issue_id", "blocked_by_issue_id")
		table.Index("blocked_by_issue_id")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "comments", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("issue_id").Constrained().CascadeOnDelete()
		table.UUID("parent_comment_id").Nullable()
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.Text("content")
		table.Timestamps()

		table.Index("issue_id", "created_at")
		table.Index("parent_comment_id")
	})
	if err != nil {
		return err
	}

	err = schema.Alter(ctx, "comments", func(table *schema.Blueprint) {
		table.Foreign("parent_comment_id").References("comments").CascadeOnDelete()
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "activities", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("issue_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("created_by_id").Nullable().References("users").NullOnDelete()
		table.Integer("activity_field")
		table.Text("message")
		table.Timestamps()

		table.Index("issue_id", "created_at")
	})
	if err != nil {
		return err
	}

	err = schema.Create(ctx, "issue_subscribers", func(table *schema.Blueprint) {
		table.ForeignUUID("issue_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("user_id").Constrained().CascadeOnDelete()
		table.Timestamp("created_at").Nullable()

		table.Primary("issue_id", "user_id")
		table.Index("user_id")
	})
	if err != nil {
		return err
	}

	// A view with no team is one of its creator's own, over "my issues".
	return schema.Create(ctx, "views", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("team_id").Nullable().Constrained().CascadeOnDelete()
		table.ForeignUUID("created_by_id").References("users").CascadeOnDelete()
		table.String("name")
		table.String("type")
		table.Boolean("is_private").Default(false)
		table.Text("payload")
		table.Timestamps()

		table.Index("team_id")
		table.Index("workspace_id", "created_by_id")
	})
}
