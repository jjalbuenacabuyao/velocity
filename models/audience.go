package models

import (
	"context"
	"strings"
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

// Viewers picks from the users those who may see the issue.
func (i *Issue) Viewers(ctx context.Context, among []uuid.UUID) ([]uuid.UUID, error) {
	return IssueViewers(ctx, i.WorkspaceID, i.TeamID, i.CreatedByID, among)
}

// IssueAudience is some of the users who may see an issue, with the issue as
// they may read it: they may all see the same ones of the issues linked to it.
type IssueAudience struct {
	Users []uuid.UUID
	Issue IssueDetails
}

// IssueAudiences splits the users who may see the issue by which of its linked
// issues they may see as well.
func IssueAudiences(ctx context.Context, issue IssueDetails, among []uuid.UUID) ([]IssueAudience, error) {
	users, err := IssueViewers(ctx, issue.WorkspaceID, issue.TeamID, issue.CreatedByID, among)
	if err != nil || len(users) == 0 {
		return nil, err
	}
	ids := issue.Linked()
	if len(ids) == 0 {
		return []IssueAudience{{Users: users, Issue: issue}}, nil
	}

	type link struct {
		ID          uuid.UUID
		TeamID      uuid.UUID
		CreatedByID *uuid.UUID
	}
	links, err := db.Table("issues").WhereIn("id", ids).Select("id", "team_id", "created_by_id").Get[link](ctx)
	if err != nil {
		return nil, err
	}

	// Which linked issues each user may see. Who may see an issue only turns on
	// its team and its creator.
	sees := map[uuid.UUID]map[uuid.UUID]bool{}
	asked := map[[2]uuid.UUID][]uuid.UUID{}
	for _, link := range links {
		owner := [2]uuid.UUID{link.TeamID}
		if link.CreatedByID != nil {
			owner[1] = *link.CreatedByID
		}
		viewers, ok := asked[owner]
		if !ok {
			viewers, err = IssueViewers(ctx, issue.WorkspaceID, link.TeamID, link.CreatedByID, users)
			if err != nil {
				return nil, err
			}
			asked[owner] = viewers
		}
		for _, viewer := range viewers {
			if sees[viewer] == nil {
				sees[viewer] = map[uuid.UUID]bool{}
			}
			sees[viewer][link.ID] = true
		}
	}

	var audiences []IssueAudience
	byLinks := map[string]int{}
	for _, user := range users {
		seen := sees[user]
		var key strings.Builder
		for _, id := range ids {
			if seen[id] {
				key.WriteString(id.String())
			}
		}
		i, ok := byLinks[key.String()]
		if !ok {
			i = len(audiences)
			byLinks[key.String()] = i
			audiences = append(audiences, IssueAudience{Issue: issue.Only(func(id uuid.UUID) bool { return seen[id] })})
		}
		audiences[i].Users = append(audiences[i].Users, user)
	}

	return audiences, nil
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
