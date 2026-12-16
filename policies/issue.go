package policies

import (
	"context"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

// An issue is its team's: who may use it depends on their role in that team.
// The workspace's admins may do anything with it.

// ViewIssue lets a team's leads and members see its issues, and a reporter the
// ones they created. Anyone else gets a 404, so they can't tell it exists.
func ViewIssue(workspace *models.Workspace, issue *models.Issue) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		role, teamRole, err := issueRoles(ctx, workspace, issue, user)
		if err != nil || canSee(role, teamRole, issue, user) {
			return err
		}

		return auth.DenyAsNotFound()
	}
}

// EditIssue covers changing and deleting an issue, for those who can see it. A
// reporter is refused the others with a 403: they know the team has them.
func EditIssue(workspace *models.Workspace, issue *models.Issue) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		role, teamRole, err := issueRoles(ctx, workspace, issue, user)
		if err != nil || canSee(role, teamRole, issue, user) {
			return err
		}
		if teamRole == "" {
			return auth.DenyAsNotFound()
		}

		return auth.Allow(false)
	}
}

// LinkIssue covers setting what blocks an issue, which reporters may not do.
func LinkIssue(workspace *models.Workspace, issue *models.Issue) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		role, teamRole, err := issueRoles(ctx, workspace, issue, user)
		if err != nil {
			return err
		}
		if role != models.RoleAdmin && teamRole == "" {
			return auth.DenyAsNotFound()
		}

		return auth.Allow(role == models.RoleAdmin || teamRole != models.TeamRoleReporter)
	}
}

// JoinTeamIssues covers putting an issue in a team, which takes being in it.
func JoinTeamIssues(workspace *models.Workspace, team *models.Team) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		role, err := membership(ctx, workspace, user)
		if err != nil || role == models.RoleAdmin {
			return err
		}

		teamRole, err := team.RoleOf(ctx, user.ID)
		if err != nil {
			return err
		}

		return auth.Allow(teamRole != "")
	}
}

func canSee(role models.WorkspaceRole, teamRole models.TeamRole, issue *models.Issue, user *models.User) bool {
	switch {
	case role == models.RoleAdmin, teamRole == models.TeamRoleLead, teamRole == models.TeamRoleMember:
		return true
	case teamRole == models.TeamRoleReporter:
		return issue.CreatedByID != nil && *issue.CreatedByID == user.ID
	}

	return false
}

// issueRoles returns the user's roles in the workspace and in the issue's team.
func issueRoles(ctx context.Context, workspace *models.Workspace, issue *models.Issue, user *models.User) (models.WorkspaceRole, models.TeamRole, error) {
	role, err := membership(ctx, workspace, user)
	if err != nil {
		return "", "", err
	}

	team, err := model.Query[models.Team]().WhereEq("id", issue.TeamID).First(ctx)
	if db.IsNotFound(err) {
		return "", "", auth.DenyAsNotFound()
	}
	if err != nil {
		return "", "", err
	}

	teamRole, err := team.RoleOf(ctx, user.ID)

	return role, teamRole, err
}
