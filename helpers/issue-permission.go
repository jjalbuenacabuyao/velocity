package helpers

import (
	"context"
	"errors"
	"strings"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"gorm.io/gorm"
)

type TeamAccess struct {
	Role     models.TeamRole
	IsAdmin  bool
	IsMember bool
}

func ResolveTeamAccess(c context.Context, wID uuid.UUID, teamID uuid.UUID, userID uuid.UUID) (TeamAccess, error) {
	access := TeamAccess{}

	role, err := repo.GetTeamMemberRole(c, teamID, userID)
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return TeamAccess{}, err
	}
	if err == nil {
		access.Role = role
		access.IsMember = true
	}

	wsRole, err := repo.GetMemberRole(c, wID, userID)
	if err != nil {
		return TeamAccess{}, err
	}
	access.IsAdmin = wsRole == models.WorkspaceRoleAdmin

	return access, nil
}

func (a TeamAccess) CanViewIssue(issue models.Issue, userID uuid.UUID) bool {
	if a.IsAdmin {
		return true
	}
	switch a.Role {
	case models.TeamRoleLead, models.TeamRoleMember:
		return true
	case models.TeamRoleReporter:
		return issue.CreatedByID == userID
	default:
		return false
	}
}

func (a TeamAccess) CanEditIssue(issue models.Issue, userID uuid.UUID) bool {
	return a.CanViewIssue(issue, userID)
}

func (a TeamAccess) CanEditIssueDependencies() bool {
	if a.IsAdmin {
		return true
	}
	return a.Role == models.TeamRoleLead || a.Role == models.TeamRoleMember
}

type IssueVisibility struct {
	UserID    uuid.UUID
	IsAdmin   bool
	TeamRoles map[uuid.UUID]models.TeamRole
}

func LoadIssueVisibility(c context.Context, wID uuid.UUID, userID uuid.UUID) (IssueVisibility, error) {
	wsRole, err := repo.GetMemberRole(c, wID, userID)
	if err != nil {
		return IssueVisibility{}, err
	}

	roles, err := repo.GetTeamRolesForUser(c, wID, userID)
	if err != nil {
		return IssueVisibility{}, err
	}

	return IssueVisibility{
		UserID:    userID,
		IsAdmin:   wsRole == models.WorkspaceRoleAdmin,
		TeamRoles: roles,
	}, nil
}

func (v IssueVisibility) CanSee(issue models.Issue) bool {
	if v.IsAdmin {
		return true
	}

	role, ok := v.TeamRoles[issue.TeamID]
	if !ok {
		return false
	}

	switch role {
	case models.TeamRoleLead, models.TeamRoleMember:
		return true
	case models.TeamRoleReporter:
		return issue.CreatedByID == v.UserID
	default:
		return false
	}
}

// Filter returns only the issues the user is allowed to see.
func (v IssueVisibility) Filter(issues []models.Issue) []models.Issue {
	if v.IsAdmin {
		return issues
	}

	visible := make([]models.Issue, 0, len(issues))
	for _, issue := range issues {
		if v.CanSee(issue) {
			visible = append(visible, issue)
		}
	}

	return visible
}

// Predicate builds the SQL equivalent of CanSee/Filter so visibility can be
// enforced inside the query (before LIMIT) rather than in memory afterward.
func (v IssueVisibility) Predicate() (condition string, args []any, ok bool) {
	if v.IsAdmin {
		return "", nil, false
	}

	var fullTeams, reporterTeams []uuid.UUID
	for teamID, role := range v.TeamRoles {
		switch role {
		case models.TeamRoleLead, models.TeamRoleMember:
			fullTeams = append(fullTeams, teamID)
		case models.TeamRoleReporter:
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
