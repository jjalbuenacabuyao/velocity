package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
)

type ProjectHealth string

const (
	HealthOnTrack  ProjectHealth = "on_track"
	HealthAtRisk   ProjectHealth = "at_risk"
	HealthOffTrack ProjectHealth = "off_track"
)

// ProjectUpdate is how someone who runs the project said it was going.
type ProjectUpdate struct {
	ID          uuid.UUID     `json:"id"`
	ProjectID   uuid.UUID     `json:"projectId"`
	CreatedByID *uuid.UUID    `json:"createdById"`
	Health      ProjectHealth `json:"health"`
	Content     string        `json:"content"`
	CreatedAt   time.Time     `json:"createdAt"`
	UpdatedAt   time.Time     `json:"updatedAt"`
}

// LatestUpdate is what the last update said of the project, without its text.
type LatestUpdate struct {
	Health    ProjectHealth `json:"health"`
	CreatedAt time.Time     `json:"createdAt"`
}

// WithLatestUpdates gives each project what its last update said, if it has one.
func WithLatestUpdates(ctx context.Context, projects []Project) error {
	ids := make([]uuid.UUID, len(projects))
	for i, project := range projects {
		ids[i] = project.ID
	}

	type row struct {
		ProjectID uuid.UUID
		Health    ProjectHealth
		CreatedAt time.Time
	}
	rows, err := db.Table("project_updates").
		WhereIn("project_id", ids).
		SelectRaw("distinct on (project_id) project_id, health, created_at").
		OrderBy("project_id").
		OrderByDesc("created_at").
		OrderByDesc("id").
		Get[row](ctx)
	if err != nil {
		return err
	}

	latest := make(map[uuid.UUID]LatestUpdate, len(rows))
	for _, row := range rows {
		latest[row.ProjectID] = LatestUpdate{Health: row.Health, CreatedAt: row.CreatedAt}
	}
	for i := range projects {
		if update, ok := latest[projects[i].ID]; ok {
			projects[i].LatestUpdate = &update
		}
	}

	return nil
}
