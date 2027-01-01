package teammembers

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

type UpdateTeamMember struct {
	Role models.TeamRole `json:"role"`
}

func (f *UpdateTeamMember) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Role, rule.Required, rule.In(models.TeamRoleLead, models.TeamRoleMember, models.TeamRoleReporter)),
	)
}

func Index(r *web.Request) *web.Response {
	_, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	users, err := model.Related[models.TeamUser](&team, "members").
		OrderBy("team_user.created_at").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	members := make([]models.TeamMember, len(users))
	for i, user := range users {
		members[i] = models.NewTeamMember(user.User, user.Join.Role)
	}

	return web.JSON(members)
}

func Update(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.ManageTeam)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateTeamMember]()
	if err != nil {
		return web.Fail(err)
	}

	var member models.TeamUser
	err = db.Transaction(r, func(ctx context.Context) error {
		var onlyLead bool
		missing := web.Errorf(http.StatusBadRequest, "The user must be a team member")
		member, onlyLead, err = lockMember(ctx, &workspace, &team, r.PathValue("user"), missing)
		if err != nil {
			return err
		}
		if onlyLead && form.Role != models.TeamRoleLead {
			return web.Errorf(http.StatusBadRequest, "A team must have at least one lead")
		}

		return model.UpdateJoinRow(ctx, &team, member.ID, db.Values{"role": form.Role}, "members")
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(models.NewTeamMember(member.User, form.Role))
}

func Destroy(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.ManageTeam)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	var files []models.Attachment
	err = db.Transaction(r, func(ctx context.Context) error {
		missing := web.Errorf(http.StatusNotFound, "Member not found")
		member, onlyLead, err := lockMember(ctx, &workspace, &team, r.PathValue("user"), missing)
		if err != nil {
			return err
		}
		if onlyLead {
			return web.Errorf(http.StatusBadRequest, "Assign another lead before removing the last one")
		}

		if _, err := model.DetachFrom(ctx, &team, "members", member.ID); err != nil {
			return err
		}
		if err := workspace.StopAutomationsOf(ctx, member.ID); err != nil {
			return err
		}
		files, err = workspace.DeleteDraftsOf(ctx, user, member.ID, &team.ID)

		return err
	})
	if err != nil {
		return web.Fail(err)
	}
	models.DeleteAttachmentFiles(r, files)

	return web.NoContent()
}

// lockMember finds a member who is about to change, and reports whether they
// are the team's only lead. It locks the workspace until the transaction ends,
// so two leads can't demote each other at the same moment.
func lockMember(ctx context.Context, workspace *models.Workspace, team *models.Team, id string, missing error) (models.TeamUser, bool, error) {
	var none models.TeamUser

	userID, err := uuid.Parse(id)
	if err != nil {
		return none, false, missing
	}

	if err := workspace.Lock(ctx); err != nil {
		return none, false, err
	}

	member, err := model.Related[models.TeamUser](team, "members").Find(ctx, userID)
	if db.IsNotFound(err) {
		return none, false, missing
	}
	if err != nil {
		return none, false, err
	}

	if member.Join.Role != models.TeamRoleLead {
		return member, false, nil
	}

	leads, err := model.Related[models.TeamUser](team, "members").
		WhereEq("team_user.role", models.TeamRoleLead).
		Count(ctx)

	return member, leads <= 1, err
}
