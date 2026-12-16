package helpers

import "github.com/jjalbuenacabuyao/velocity/internal/repository"

// Permissions answers what a user may do in a workspace, team or page. Its
// methods live in the per-resource helper files.
type Permissions struct {
	teamRepo            *repository.TeamRepo
	teamMemberRepo      *repository.TeamMemberRepo
	workspaceMemberRepo *repository.WorkspaceMemberRepo
}

func NewPermissions(
	teamRepo *repository.TeamRepo,
	teamMemberRepo *repository.TeamMemberRepo,
	workspaceMemberRepo *repository.WorkspaceMemberRepo,
) *Permissions {
	return &Permissions{
		teamRepo:            teamRepo,
		teamMemberRepo:      teamMemberRepo,
		workspaceMemberRepo: workspaceMemberRepo,
	}
}
