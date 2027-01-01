package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createIssueTemplatesTables(ctx context.Context) error {
	err := schema.Create(ctx, "issue_templates", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("workspace_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("status_id").Nullable().References("statuses").NullOnDelete()
		table.ForeignUUID("priority_level_id").Nullable().References("priority_levels").NullOnDelete()
		table.ForeignUUID("assignee_id").Nullable().References("users").NullOnDelete()
		table.String("name")
		table.String("title")
		table.Text("description")
		table.Timestamps()

		table.Index("workspace_id")
	})
	if err != nil {
		return err
	}

	return schema.Create(ctx, "issue_template_tag", func(table *schema.Blueprint) {
		table.ForeignUUID("issue_template_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("tag_id").Constrained().CascadeOnDelete()

		table.Primary("issue_template_id", "tag_id")
		table.Index("tag_id")
	})
}
