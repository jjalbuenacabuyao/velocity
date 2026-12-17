package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

// Project is a body of work that belongs to one team.
type Project struct {
	ID              uuid.UUID  `json:"id"`
	WorkspaceID     uuid.UUID  `json:"workspaceId"`
	TeamID          uuid.UUID  `json:"teamId"`
	PriorityLevelID *uuid.UUID `json:"priorityLevelId"`
	CreatedByID     *uuid.UUID `json:"createdById"`
	Name            string     `json:"name"`
	Description     string     `json:"description"`
	StartDate       *time.Time `json:"startDate"`
	DueDate         *time.Time `json:"dueDate"`
	CreatedAt       time.Time  `json:"createdAt"`
	UpdatedAt       time.Time  `json:"updatedAt"`

	Team *Team `json:"team,omitzero" model:"belongs_to"`
}

// ProjectProgress is a project with the progress of its issues.
type ProjectProgress struct {
	Project
	Progress
}

// WithTeams gives each project its team, if the user may see that team: the
// workspace's projects are listed to all its members, but its teams are not.
func (w *Workspace) WithTeams(ctx context.Context, user *User, role WorkspaceRole, projects []Project) error {
	teams, err := w.TeamsFor(ctx, user, role)
	if err != nil {
		return err
	}

	visible := make(map[uuid.UUID]Team, len(teams))
	for _, team := range teams {
		visible[team.ID] = team
	}
	for i := range projects {
		if team, ok := visible[projects[i].TeamID]; ok {
			projects[i].Team = &team
		}
	}

	return nil
}

// TakeFromOtherTeams takes the project off the issues of every team but its
// own, and records that in their history. An issue's project is its team's.
func (p *Project) TakeFromOtherTeams(ctx context.Context, userID uuid.UUID) error {
	issues, err := model.Query[Issue]().
		WhereEq("project_id", p.ID).
		Where("team_id", "!=", p.TeamID).
		Get(ctx)
	if err != nil {
		return err
	}

	for _, issue := range issues {
		if err := model.Update(ctx, &issue, db.Values{"project_id": nil}); err != nil {
			return err
		}
		change := Change{Field: ActivityProject, Message: "removed from project"}
		if err := issue.Record(ctx, userID, change); err != nil {
			return err
		}
	}

	return nil
}
