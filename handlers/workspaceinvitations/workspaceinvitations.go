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
	"app/handlers/invitations"
	"app/models"
	"app/policies"
)

type StoreInvitations struct {
	Emails []string             `json:"emails" transform:"lowercase"`
	Role   models.WorkspaceRole `json:"role"`
}

func (f *StoreInvitations) Rules() validation.Rules {
	return validation.For(f,
		invitations.Addresses(&f.Emails),
		rule.Field(&f.Role, rule.Required, rule.In(models.RoleAdmin, models.RoleMember)),
	)
}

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

func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreInvitations]()
	if err != nil {
		return web.Fail(err)
	}

	if err := invitations.Throttle(r, len(form.Emails)); err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	var batch models.InvitationBatch

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		batch, err = workspace.InviteAll(ctx, user, nil, form.Emails, string(form.Role))

		return err
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(batch)
}

func Resend(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	if err := invitations.Throttle(r, 1); err != nil {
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
