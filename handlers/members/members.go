package members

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

type StoreMember struct {
	Email string `json:"email" transform:"lowercase"`
}

func (f *StoreMember) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email, rule.Max(255)),
	)
}

type UpdateMember struct {
	Role models.WorkspaceRole `json:"role"`
}

func (f *UpdateMember) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Role, rule.Required, rule.In(models.RoleAdmin, models.RoleMember)),
	)
}

func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	users, err := model.Related[models.WorkspaceUser](&workspace, "members").
		OrderBy("workspace_user.created_at").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	members := make([]models.Member, len(users))
	for i, user := range users {
		members[i] = models.Member{User: user.User, Role: user.Join.Role}
	}

	return web.JSON(members)
}

// Store adds an existing user to the workspace as a member.
func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreMember]()
	if err != nil {
		return web.Fail(err)
	}

	user, err := model.Query[models.User]().WhereEq("email", form.Email).First(r)
	if db.IsNotFound(err) {
		return web.Abortf(http.StatusNotFound, "No user found with that email")
	}
	if err != nil {
		return web.Fail(err)
	}

	link := map[uuid.UUID]db.Values{user.ID: {"role": models.RoleMember}}
	err = model.AttachWith(r, &workspace, "members", link)
	if db.IsUniqueViolation(err) {
		return web.Abortf(http.StatusConflict, "User is already a member")
	}
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(models.Member{User: user, Role: models.RoleMember})
}

// Update changes a member's role.
func Update(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateMember]()
	if err != nil {
		return web.Fail(err)
	}

	var member models.WorkspaceUser
	err = db.Transaction(r, func(ctx context.Context) error {
		member, err = lockMember(ctx, &workspace, r.PathValue("user"), form.Role != models.RoleAdmin)
		if err != nil {
			return err
		}

		return model.UpdateJoinRow(ctx, &workspace, "members", member.ID, db.Values{"role": form.Role})
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(models.Member{User: member.User, Role: form.Role})
}

// Destroy removes a member from the workspace and from its teams.
func Destroy(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		member, err := lockMember(ctx, &workspace, r.PathValue("user"), true)
		if err != nil {
			return err
		}

		if _, err := model.Detach(ctx, &workspace, "members", member.ID); err != nil {
			return err
		}

		return leaveTeams(ctx, &workspace, &member.User)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// leaveTeams takes a user out of every team of the workspace they're leaving.
func leaveTeams(ctx context.Context, workspace *models.Workspace, user *models.User) error {
	teams, err := model.Related[models.Team](user, "teams").
		WhereEq("teams.workspace_id", workspace.ID).
		Get(ctx)
	if err != nil {
		return err
	}

	_, err = model.Detach(ctx, user, "teams", teams...)

	return err
}

// lockMember finds a member who is about to change, and refuses to take the
// admin role from the only admin. It locks the workspace until the transaction
// ends, so two admins can't demote each other at the same moment.
func lockMember(ctx context.Context, workspace *models.Workspace, id string, losesAdmin bool) (models.WorkspaceUser, error) {
	var none models.WorkspaceUser
	notFound := web.Errorf(http.StatusNotFound, "Member not found")

	userID, err := uuid.Parse(id)
	if err != nil {
		return none, notFound
	}

	if err := workspace.Lock(ctx); err != nil {
		return none, err
	}

	member, err := model.Related[models.WorkspaceUser](workspace, "members").Find(ctx, userID)
	if db.IsNotFound(err) {
		return none, notFound
	}
	if err != nil {
		return none, err
	}

	if !losesAdmin || member.Join.Role != models.RoleAdmin {
		return member, nil
	}

	admins, err := model.Related[models.WorkspaceUser](workspace, "members").
		WhereEq("workspace_user.role", models.RoleAdmin).
		Count(ctx)
	if err != nil {
		return none, err
	}
	if admins <= 1 {
		return none, web.Errorf(http.StatusBadRequest, "Workspace must have at least one admin")
	}

	return member, nil
}
