package models

import (
	"context"
	"slices"
	"uuid"

	"go.laravel.com/model"
)

type RoadmapProject struct {
	Project
	// Progress is left out for those who may see only some of the project's
	// issues, or none: it would say something else to each of them.
	Progress   *Progress          `json:"progress"`
	Milestones []ProjectMilestone `json:"milestones"`
}

// Roadmap lists the workspace's projects with what places them in time. Every
// member may see every project.
func (w *Workspace) Roadmap(ctx context.Context, user *User) ([]RoadmapProject, error) {
	role, err := w.RoleOf(ctx, user.ID)
	if err != nil {
		return nil, err
	}
	visibility, err := w.VisibilityFor(ctx, user, role)
	if err != nil {
		return nil, err
	}

	projects, err := model.Related[Project](w, "projects").OrderBy("created_at").OrderBy("id").Get(ctx)
	if err != nil {
		return nil, err
	}
	if err := w.WithTeams(ctx, user, role, projects); err != nil {
		return nil, err
	}
	if err := WithLatestUpdates(ctx, projects); err != nil {
		return nil, err
	}

	ids := make([]uuid.UUID, len(projects))
	for i, project := range projects {
		ids[i] = project.ID
	}
	progress, err := ProgressBy(ctx, "project_id", ids, visibility)
	if err != nil {
		return nil, err
	}
	milestones, err := MilestonesOf(ctx, ids)
	if err != nil {
		return nil, err
	}

	roadmap := make([]RoadmapProject, len(projects))
	for i, project := range projects {
		roadmap[i] = RoadmapProject{Project: project, Milestones: []ProjectMilestone{}}
		if visibility.All || slices.Contains(visibility.Teams, project.TeamID) {
			counted := progress[project.ID]
			roadmap[i].Progress = &counted
		}
		for _, milestone := range milestones {
			if milestone.ProjectID == project.ID {
				roadmap[i].Milestones = append(roadmap[i].Milestones, milestone)
			}
		}
	}

	return roadmap, nil
}
