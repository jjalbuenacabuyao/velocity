package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
)

// IssueState is how an issue stood from CreatedAt until its next state. The
// reports are worked out from these, as the history only keeps sentences.
type IssueState struct {
	ID          uuid.UUID
	IssueID     uuid.UUID
	SprintID    *uuid.UUID
	StatusType  StatusType
	StoryPoints *int
	CreatedAt   time.Time
}

// Track saves the state the issue is in, unless it was already in it. Call it
// inside the change's transaction, with the workspace locked. A sprint that is
// deleted leaves the states by itself.
func (i *Issue) Track(ctx context.Context) error {
	_, err := db.Exec(ctx, `insert into issue_states (id, issue_id, sprint_id, status_type, story_points, created_at)
		select gen_random_uuid(), issues.id, issues.sprint_id, statuses.status_type, issues.story_points, ?
		from issues
		join statuses on statuses.id = issues.status_id
		left join lateral (
			select * from issue_states
			where issue_id = issues.id
			order by created_at desc
			limit 1
		) last on true
		where issues.id = ? and (
			last.id is null
			or last.status_type <> statuses.status_type
			or last.sprint_id is distinct from issues.sprint_id
			or last.story_points is distinct from issues.story_points
		)`, time.Now().UTC(), i.ID)

	return err
}

// stateAt is the last state that began before the time.
func stateAt(states []IssueState, at time.Time) (IssueState, bool) {
	for i := len(states) - 1; i >= 0; i-- {
		if states[i].CreatedAt.Before(at) {
			return states[i], true
		}
	}

	return IssueState{}, false
}
