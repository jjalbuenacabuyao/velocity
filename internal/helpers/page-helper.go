package helpers

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

func (val *Validator) ValidatePageExist(c context.Context, pID string) (domain.Page, error) {
	id, err := uuid.Parse(pID)
	if err != nil {
		return domain.Page{}, err
	}

	p, err := val.pageRepo.GetPageByID(c, id)
	if err != nil {
		return domain.Page{}, err
	}

	return p, nil
}

// ValidatePageInWorkspace resolves the page and confirms the workspace in one
// step, so a page in another workspace is indistinguishable from a missing one.
func (val *Validator) ValidatePageInWorkspace(c context.Context, pID string, wID uuid.UUID) (domain.Page, error) {
	p, err := val.ValidatePageExist(c, pID)
	if err != nil {
		return domain.Page{}, err
	}

	if p.WorkspaceID != wID {
		return domain.Page{}, ErrNotInWorkspace
	}

	return p, nil
}

// PageAccess is what the caller may do with one page.
type PageAccess struct {
	CanView   bool
	CanEdit   bool
	CanDelete bool
}

// ResolvePageAccess answers the three questions the page handlers ask.
//
// A workspace-level page is readable and writable by any workspace member —
// which the WorkspaceMember middleware has already proven by the time a
// handler runs — and deletable by its author or a workspace admin.
//
// A team-level page is readable and writable by that team's members and by
// workspace admins, and deletable by its author, the team lead, or a workspace
// admin. The team check is repeated here rather than left to middleware
// because the detail/update/delete routes hang off the workspace group, where
// TeamMember() never runs.
func (perm *Permissions) ResolvePageAccess(c context.Context, wID uuid.UUID, page domain.Page, userID uuid.UUID) (PageAccess, error) {
	isAuthor := page.CreatedByID == userID

	if page.TeamID == nil {
		isAdmin, err := perm.isWorkspaceAdmin(c, wID, userID)
		if err != nil {
			return PageAccess{}, err
		}

		return PageAccess{
			CanView:   true,
			CanEdit:   true,
			CanDelete: isAuthor || isAdmin,
		}, nil
	}

	access, err := perm.ResolveTeamAccess(c, wID, *page.TeamID, userID)
	if err != nil {
		return PageAccess{}, err
	}

	inScope := access.IsMember || access.IsAdmin

	return PageAccess{
		CanView:   inScope,
		CanEdit:   inScope,
		CanDelete: inScope && (isAuthor || access.IsAdmin || access.Role == domain.TeamRoleLead),
	}, nil
}

func (perm *Permissions) isWorkspaceAdmin(c context.Context, wID uuid.UUID, userID uuid.UUID) (bool, error) {
	role, err := perm.workspaceMemberRepo.GetMemberRole(c, wID, userID)
	if err != nil {
		return false, err
	}

	return role == domain.WorkspaceRoleAdmin, nil
}
