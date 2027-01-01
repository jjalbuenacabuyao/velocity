package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"

	"app/events"
)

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

	// LatestUpdate is filled in by WithLatestUpdates.
	LatestUpdate *LatestUpdate `json:"latestUpdate" db:"-"`

	Team       *Team              `json:"team,omitzero" model:"belongs_to"`
	Milestones []ProjectMilestone `json:"-" model:"has_many"`
	Updates    []ProjectUpdate    `json:"-" model:"has_many"`
}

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

// TakeFromOtherTeams takes the project, and with it its milestones, off the
// issues of every team but its own: an issue's project is its team's. Call it inside the move's transaction.
func (p *Project) TakeFromOtherTeams(ctx context.Context, actor *User) error {
	issues, err := model.Query[Issue]().
		WhereEq("project_id", p.ID).
		Where("team_id", "!=", p.TeamID).
		Get(ctx)
	if err != nil {
		return err
	}

	return takeProjectFrom(ctx, actor, issues)
}

// TakeFromIssues takes the project off all its issues, before it is deleted.
func (p *Project) TakeFromIssues(ctx context.Context, actor *User) error {
	issues, err := model.Query[Issue]().WhereEq("project_id", p.ID).Get(ctx)
	if err != nil {
		return err
	}

	return takeProjectFrom(ctx, actor, issues)
}

func takeProjectFrom(ctx context.Context, actor *User, issues []Issue) error {
	change := Change{Field: ActivityProject, Message: "removed from project"}
	for _, issue := range issues {
		if err := model.Update(ctx, &issue, db.Values{"project_id": nil, "milestone_id": nil}); err != nil {
			return err
		}
		if err := issue.Record(ctx, actor.ID, change); err != nil {
			return err
		}
		if err := issue.NotifyFollowers(ctx, actor, NotificationActivity, change); err != nil {
			return err
		}
		if err := event.Dispatch(ctx, events.IssueChanged{WorkspaceID: issue.WorkspaceID, IssueID: issue.ID}); err != nil {
			return err
		}
	}

	return nil
}
