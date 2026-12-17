package teaminvitations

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
	Email string          `json:"email" transform:"lowercase"`
	Role  models.TeamRole `json:"role"`
}

func (f *StoreInvitation) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email, rule.Max(255)),
		rule.Field(&f.Role, rule.Required, rule.In(models.TeamRoleLead, models.TeamRoleMember, models.TeamRoleReporter)),
	)
}

// Index lists the team's pending invitations.
func Index(r *web.Request) *web.Response {
	_, team, err := access.Team(r, policies.ManageTeam)
	if err != nil {
		return web.Fail(err)
	}

	invitations, err := model.Query[models.Invitation]().
		WhereEq("team_id", team.ID).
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

// Store invites an email address to the team, and to the workspace as a member
// if it isn't in it. An address that is already invited gets a new link.
func Store(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.ManageTeam)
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

		if err := refuseMembers(ctx, &workspace, &team, form.Email); err != nil {
			return err
		}

		invitation, err = workspace.Invite(ctx, user, &team, form.Email, string(form.Role))

		return err
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(invitation)
}

// Resend gives an invitation a new link and sends it again.
func Resend(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.ManageTeam)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	var invitation models.Invitation

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		invitation, err = find(ctx, &team, r.PathValue("invitation"))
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
	_, team, err := access.Team(r, policies.ManageTeam)
	if err != nil {
		return web.Fail(err)
	}

	invitation, err := find(r, &team, r.PathValue("invitation"))
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &invitation); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// refuseMembers turns away an address that already belongs to someone in the
// team, or in the workspace, whom the team's own member list is for.
func refuseMembers(ctx context.Context, workspace *models.Workspace, team *models.Team, email string) error {
	user, err := model.Query[models.User]().WhereEq("email", email).First(ctx)
	if db.IsNotFound(err) {
		return nil
	}
	if err != nil {
		return err
	}

	teamRole, err := team.RoleOf(ctx, user.ID)
	if err != nil {
		return err
	}
	if teamRole != "" {
		return web.Errorf(http.StatusConflict, "User is already a team member")
	}

	workspaceRole, err := workspace.RoleOf(ctx, user.ID)
	if err != nil {
		return err
	}
	if workspaceRole != "" {
		return web.Errorf(http.StatusBadRequest, "Add workspace members to the team from the list")
	}

	return nil
}

// find looks an invitation up among the team's own.
func find(ctx context.Context, team *models.Team, id string) (models.Invitation, error) {
	notFound := web.Errorf(http.StatusNotFound, "Invitation not found")

	invitationID, err := uuid.Parse(id)
	if err != nil {
		return models.Invitation{}, notFound
	}

	invitation, err := model.Query[models.Invitation]().
		WhereEq("id", invitationID).
		WhereEq("team_id", team.ID).
		First(ctx)
	if db.IsNotFound(err) {
		return invitation, notFound
	}

	return invitation, err
}
