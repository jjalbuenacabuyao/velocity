package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

type Team struct {
	ID          uuid.UUID  `json:"id"`
	WorkspaceID uuid.UUID  `json:"workspaceId"`
	Name        string     `json:"name"`
	TeamCode    string     `json:"teamCode"`
	Description string     `json:"description"`
	CreatedByID *uuid.UUID `json:"createdById"`
	CreatedAt   time.Time  `json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`

	Members  []TeamUser `json:"-" model:"belongs_to_many,table=team_user,related_column=user_id"`
	Projects []Project  `json:"-" model:"has_many"`
	Sprints  []Sprint   `json:"-" model:"has_many"`
	Pages    []Page     `json:"-" model:"has_many"`
}

type TeamRole string

const (
	TeamRoleLead     TeamRole = "lead"
	TeamRoleMember   TeamRole = "member"
	TeamRoleReporter TeamRole = "reporter"
)

// TeamMembership is a row of team_user.
type TeamMembership struct {
	Role      TeamRole
	CreatedAt time.Time
}

// TeamUser is one of a team's users, with their row of team_user.
type TeamUser struct {
	User
	Join TeamMembership `json:"-" model:"join"`
}

// UserTeam is one of a user's teams, with their row of team_user.
type UserTeam struct {
	Team
	Join TeamMembership `json:"-" model:"join"`
}

// TeamMember is how the API describes a user of a team.
type TeamMember struct {
	User
	Role     TeamRole `json:"role"`
	IsLeader bool     `json:"isLeader"`
}

func NewTeamMember(user User, role TeamRole) TeamMember {
	return TeamMember{User: user, Role: role, IsLeader: role == TeamRoleLead}
}

// RoleOf returns the user's role in the team, or "" if they aren't in it.
func (t *Team) RoleOf(ctx context.Context, userID uuid.UUID) (TeamRole, error) {
	user, err := model.Related[TeamUser](t, "members").Find(ctx, userID)
	if db.IsNotFound(err) {
		return "", nil
	}
	if err != nil {
		return "", err
	}

	return user.Join.Role, nil
}

// TeamsFor lists the teams of the workspace that one of its members can see,
// oldest first: all of them for an admin, and otherwise the ones they're in.
func (w *Workspace) TeamsFor(ctx context.Context, user *User, role WorkspaceRole) ([]Team, error) {
	teams := model.Related[Team](w, "teams")
	if role != RoleAdmin {
		teams = model.Related[Team](user, "teams").WhereEq("teams.workspace_id", w.ID)
	}

	return teams.OrderBy("teams.created_at").Get(ctx)
}
