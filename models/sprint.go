package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

// Sprint is a team's timebox of work.
type Sprint struct {
	ID             uuid.UUID  `json:"id"`
	WorkspaceID    uuid.UUID  `json:"workspaceId"`
	TeamID         uuid.UUID  `json:"teamId"`
	SprintStatusID *uuid.UUID `json:"sprintStatusId"`
	CreatedByID    *uuid.UUID `json:"createdById"`
	Title          string     `json:"title"`
	Description    string     `json:"description"`
	StartDate      *time.Time `json:"startDate"`
	EndDate        *time.Time `json:"endDate"`
	Capacity       *int       `json:"capacity"`
	CreatedAt      time.Time  `json:"createdAt"`
	UpdatedAt      time.Time  `json:"updatedAt"`
}

// SprintProgress is a sprint with the progress of its issues.
type SprintProgress struct {
	Sprint
	Progress
}

// VisibleSprints narrows a query on sprints to those the user may see: a draft
// is its creator's alone.
func VisibleSprints(query *model.Builder[Sprint], userID uuid.UUID) *model.Builder[Sprint] {
	return query.WhereRaw(`sprints.created_by_id = ? or not exists (
		select 1 from sprint_statuses
		where sprint_statuses.id = sprints.sprint_status_id and sprint_statuses.sprint_status_type = ?
	)`, userID, SprintDraft)
}

// IsDraft says whether the sprint is a draft, which is its creator's alone. It
// is what VisibleSprints leaves out for everyone else.
func (s Sprint) IsDraft(ctx context.Context) (bool, error) {
	if s.SprintStatusID == nil {
		return false, nil
	}

	return db.Table("sprint_statuses").
		WhereEq("id", *s.SprintStatusID).
		WhereEq("sprint_status_type", SprintDraft).
		Exists(ctx)
}

// HasOtherActiveSprint says whether a sprint of the team besides this one is
// active. A team has at most one.
func (t *Team) HasOtherActiveSprint(ctx context.Context, sprintID uuid.UUID) (bool, error) {
	return db.Table("sprints").
		Join("sprint_statuses", "sprint_statuses.id", "=", "sprints.sprint_status_id").
		WhereEq("sprints.team_id", t.ID).
		Where("sprints.id", "!=", sprintID).
		WhereEq("sprint_statuses.sprint_status_type", SprintActive).
		Exists(ctx)
}
