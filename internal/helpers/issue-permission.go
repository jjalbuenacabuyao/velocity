package helpers

import (
	"context"
	"errors"
	"strings"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type TeamAccess struct {
	Role     domain.TeamRole
	IsAdmin  bool
	IsMember bool
}

func (perm *Permissions) ResolveTeamAccess(c context.Context, wID uuid.UUID, teamID uuid.UUID, userID uuid.UUID) (TeamAccess, error) {
	access := TeamAccess{}

	role, err := perm.teamMemberRepo.GetTeamMemberRole(c, teamID, userID)
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return TeamAccess{}, err
	}
	if err == nil {
		access.Role = role
		access.IsMember = true
	}

	wsRole, err := perm.workspaceMemberRepo.GetMemberRole(c, wID, userID)
	if err != nil {
		return TeamAccess{}, err
	}
	access.IsAdmin = wsRole == domain.WorkspaceRoleAdmin

	return access, nil
}

func (a TeamAccess) CanViewIssue(issue domain.Issue, userID uuid.UUID) bool {
	if a.IsAdmin {
		return true
	}
	switch a.Role {
	case domain.TeamRoleLead, domain.TeamRoleMember:
		return true
	case domain.TeamRoleReporter:
		return issue.CreatedByID == userID
	default:
		return false
	}
}

func (a TeamAccess) CanEditIssue(issue domain.Issue, userID uuid.UUID) bool {
	return a.CanViewIssue(issue, userID)
}

func (a TeamAccess) CanEditIssueDependencies() bool {
	if a.IsAdmin {
		return true
	}
	return a.Role == domain.TeamRoleLead || a.Role == domain.TeamRoleMember
}

type IssueVisibility struct {
	UserID    uuid.UUID
	IsAdmin   bool
	TeamRoles map[uuid.UUID]domain.TeamRole
}

func (perm *Permissions) LoadIssueVisibility(c context.Context, wID uuid.UUID, userID uuid.UUID) (IssueVisibility, error) {
	wsRole, err := perm.workspaceMemberRepo.GetMemberRole(c, wID, userID)
	if err != nil {
		return IssueVisibility{}, err
	}

	roles, err := perm.teamRepo.GetTeamRolesForUser(c, wID, userID)
	if err != nil {
		return IssueVisibility{}, err
	}

	return IssueVisibility{
		UserID:    userID,
		IsAdmin:   wsRole == domain.WorkspaceRoleAdmin,
		TeamRoles: roles,
	}, nil
}

func (v IssueVisibility) CanSee(issue domain.Issue) bool {
	if v.IsAdmin {
		return true
	}

	role, ok := v.TeamRoles[issue.TeamID]
	if !ok {
		return false
	}

	switch role {
	case domain.TeamRoleLead, domain.TeamRoleMember:
		return true
	case domain.TeamRoleReporter:
		return issue.CreatedByID == v.UserID
	default:
		return false
	}
}

// Filter returns only the issues the user is allowed to see.
func (v IssueVisibility) Filter(issues []domain.Issue) []domain.Issue {
	if v.IsAdmin {
		return issues
	}

	visible := make([]domain.Issue, 0, len(issues))
	for _, issue := range issues {
		if v.CanSee(issue) {
			visible = append(visible, issue)
		}
	}

	return visible
}

func (v IssueVisibility) Predicate() (condition string, args []any, ok bool) {
	if v.IsAdmin {
		return "", nil, false
	}

	var fullTeams, reporterTeams []uuid.UUID
	for teamID, role := range v.TeamRoles {
		switch role {
		case domain.TeamRoleLead, domain.TeamRoleMember:
			fullTeams = append(fullTeams, teamID)
		case domain.TeamRoleReporter:
			reporterTeams = append(reporterTeams, teamID)
		}
	}

	var clauses []string
	if len(fullTeams) > 0 {
		clauses = append(clauses, "issues.team_id IN ?")
		args = append(args, fullTeams)
	}
	if len(reporterTeams) > 0 {
		clauses = append(clauses, "(issues.team_id IN ? AND issues.created_by_id = ?)")
		args = append(args, reporterTeams, v.UserID)
	}

	if len(clauses) == 0 {
		return "1 = 0", nil, true
	}

	return "(" + strings.Join(clauses, " OR ") + ")", args, true
}
