package migrations

import (
	"context"

	"go.laravel.com/db"
)

// orderIssuesUniquely gives every issue of a workspace its own order key, in the
// order they have now. New issues often shared one, and nothing sorts between
// two equal keys, so an issue dragged between them went after both.
func orderIssuesUniquely(ctx context.Context) error {
	_, err := db.Exec(ctx, `update issues set sort_order = ranked.sort_order
		from (
			select id, 'm' || lpad((row_number() over (
				partition by workspace_id order by sort_order collate "C", id
			))::text, 8, '0') as sort_order
			from issues
		) ranked
		where issues.id = ranked.id`)

	return err
}
