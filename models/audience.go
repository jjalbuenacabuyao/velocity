package models

import (
	"context"
	"uuid"

	"go.laravel.com/db"
)

// Who may see something, for telling them as it changes. Each answers for the
// users it is given, which are the ones with the workspace open. They say what
// policies.ViewIssue, policies.ViewTeam and Visibility.Scope say, so a change
// to one of them is a change to all.

func IssueViewers(ctx context.Context, workspaceID, teamID uuid.UUID, createdByID *uuid.UUID, among []uuid.UUID) ([]uuid.UUID, error) {
	creator := uuid.UUID{}
	if createdByID != nil {
		creator = *createdByID
	}

	return viewers(ctx, workspaceID, teamID, among,
		"(team_user.role in (?, ?) or (team_user.role = ? and team_user.user_id = ?))",
		TeamRoleLead, TeamRoleMember, TeamRoleReporter, creator)
}

func TeamViewers(ctx context.Context, workspaceID, teamID uuid.UUID, among []uuid.UUID) ([]uuid.UUID, error) {
	return viewers(ctx, workspaceID, teamID, among, "true")
}

func viewers(ctx context.Context, workspaceID, teamID uuid.UUID, among []uuid.UUID, condition string, args ...any) ([]uuid.UUID, error) {
	if len(among) == 0 {
		return nil, nil
	}

	admins, err := db.Table("workspace_user").
		WhereEq("workspace_id", workspaceID).
		WhereEq("role", RoleAdmin).
		WhereIn("user_id", among).
		Pluck[uuid.UUID](ctx, "user_id")
	if err != nil {
		return nil, err
	}

	// A member of the team who has since left the workspace sees nothing.
	members, err := db.Table("team_user").
		Join("workspace_user", "workspace_user.user_id", "=", "team_user.user_id").
		WhereEq("workspace_user.workspace_id", workspaceID).
		WhereEq("team_user.team_id", teamID).
		WhereIn("team_user.user_id", among).
		WhereRaw(condition, args...).
		Pluck[uuid.UUID](ctx, "team_user.user_id")
	if err != nil {
		return nil, err
	}

	seen := make(map[uuid.UUID]struct{}, len(admins)+len(members))
	var users []uuid.UUID
	for _, id := range append(admins, members...) {
		if _, ok := seen[id]; !ok {
			seen[id] = struct{}{}
			users = append(users, id)
		}
	}

	return users, nil
}
