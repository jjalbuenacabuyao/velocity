package models

type WorkspaceRole string

const (
	WorkspaceRoleAdmin  WorkspaceRole = "admin"
	WorkspaceRoleMember WorkspaceRole = "member"
)

func (r WorkspaceRole) IsValid() bool {
	return r == WorkspaceRoleAdmin || r == WorkspaceRoleMember
}
