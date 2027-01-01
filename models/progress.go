package models

import (
	"context"
	"fmt"
	"math"
	"uuid"

	"go.laravel.com/db"
)

type Progress struct {
	IssueCount     int `json:"issueCount"`
	DoneIssueCount int `json:"doneIssueCount"`
	DonePercentage int `json:"donePercentage"`
}

// ProgressBy counts the top-level issues the visibility takes in, and the done
// ones, of each project, milestone or sprint. The column is the one of issues
// that says which: project_id, milestone_id or sprint_id. One with no issues
// isn't in the result, and so is all zeros.
func ProgressBy(ctx context.Context, column string, ids []uuid.UUID, visibility Visibility) (map[uuid.UUID]Progress, error) {
	progress := map[uuid.UUID]Progress{}
	if len(ids) == 0 {
		return progress, nil
	}

	type row struct {
		GroupID uuid.UUID
		Total   int
		Done    int
	}
	rows, err := visibility.Scope(db.Table("issues")).
		Join("statuses", "statuses.id", "=", "issues.status_id").
		WhereIn("issues."+column, ids).
		WhereNull("issues.parent_issue_id").
		SelectRaw("issues." + column + " as group_id").
		SelectRaw("count(*) as total").
		SelectRaw(fmt.Sprintf("count(*) filter (where statuses.status_type = %d) as done", StatusDone)).
		GroupBy("group_id").
		Get[row](ctx)
	if err != nil {
		return nil, err
	}

	for _, row := range rows {
		progress[row.GroupID] = Progress{
			IssueCount:     row.Total,
			DoneIssueCount: row.Done,
			DonePercentage: int(math.Round(float64(row.Done) / float64(row.Total) * 100)),
		}
	}

	return progress, nil
}
