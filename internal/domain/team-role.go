package domain

type TeamRole string

const (
	TeamRoleLead     TeamRole = "lead"
	TeamRoleMember   TeamRole = "member"
	TeamRoleReporter TeamRole = "reporter"
)

func (r TeamRole) IsValid() bool {
	return r == TeamRoleLead || r == TeamRoleMember || r == TeamRoleReporter
}
