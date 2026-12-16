package middleware

import "github.com/jjalbuenacabuyao/velocity/internal/repository"

// Access holds the middleware that gates workspace- and team-scoped routes.
type Access struct {
	userRepo            *repository.UserRepo
	teamRepo            *repository.TeamRepo
	teamMemberRepo      *repository.TeamMemberRepo
	workspaceMemberRepo *repository.WorkspaceMemberRepo
}

func NewAccess(
	userRepo *repository.UserRepo,
	teamRepo *repository.TeamRepo,
	teamMemberRepo *repository.TeamMemberRepo,
	workspaceMemberRepo *repository.WorkspaceMemberRepo,
) *Access {
	return &Access{
		userRepo:            userRepo,
		teamRepo:            teamRepo,
		teamMemberRepo:      teamMemberRepo,
		workspaceMemberRepo: workspaceMemberRepo,
	}
}
