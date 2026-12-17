package workspaceinvitations

import (
	"context"
	"net/http"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

type StoreInvitation struct {
	Email string               `json:"email" transform:"lowercase"`
	Role  models.WorkspaceRole `json:"role"`
}

func (f *StoreInvitation) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email, rule.Max(255)),
		rule.Field(&f.Role, rule.Required, rule.In(models.RoleAdmin, models.RoleMember)),
	)
}

// Index lists the workspace's pending invitations, not those to its teams.
func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	invitations, err := model.Query[models.Invitation]().
		WhereEq("workspace_id", workspace.ID).
		WhereNull("team_id").
		OrderBy("created_at").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}
	if invitations == nil {
		invitations = []models.Invitation{}
	}

	return web.JSON(invitations)
}

// Store invites an email address to the workspace. An address that is already
// invited gets a new link.
func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreInvitation]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	var invitation models.Invitation

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		member, err := isMember(ctx, &workspace, form.Email)
		if err != nil {
			return err
		}
		if member {
			return web.Errorf(http.StatusConflict, "User is already a member")
		}

		invitation, err = workspace.Invite(ctx, user, nil, form.Email, string(form.Role))

		return err
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(invitation)
}

// Resend gives an invitation a new link and sends it again.
func Resend(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	var invitation models.Invitation

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		invitation, err = find(ctx, &workspace, r.PathValue("invitation"))
		if err != nil {
			return err
		}

		invitation, err = invitation.Resend(ctx, user)

		return err
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(invitation)
}

// Destroy cancels an invitation.
func Destroy(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	invitation, err := find(r, &workspace, r.PathValue("invitation"))
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &invitation); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// isMember reports whether the address belongs to someone already in the
// workspace.
func isMember(ctx context.Context, workspace *models.Workspace, email string) (bool, error) {
	user, err := model.Query[models.User]().WhereEq("email", email).First(ctx)
	if db.IsNotFound(err) {
		return false, nil
	}
	if err != nil {
		return false, err
	}

	role, err := workspace.RoleOf(ctx, user.ID)

	return role != "", err
}

// find looks an invitation up among the workspace's own.
func find(ctx context.Context, workspace *models.Workspace, id string) (models.Invitation, error) {
	notFound := web.Errorf(http.StatusNotFound, "Invitation not found")

	invitationID, err := uuid.Parse(id)
	if err != nil {
		return models.Invitation{}, notFound
	}

	invitation, err := model.Query[models.Invitation]().
		WhereEq("id", invitationID).
		WhereEq("workspace_id", workspace.ID).
		WhereNull("team_id").
		First(ctx)
	if db.IsNotFound(err) {
		return invitation, notFound
	}

	return invitation, err
}
