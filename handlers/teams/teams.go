package teams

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

type StoreTeam struct {
	Name        string      `json:"name"`
	TeamCode    string      `json:"teamCode"`
	Description string      `json:"description"`
	MemberIDs   []uuid.UUID `json:"memberIds"`
}

func (f *StoreTeam) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.TeamCode, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Required, rule.Max(10000)),
	)
}

// UpdateTeam has no team code: issue numbers are counted per code, so it can't
// change. A description may be cleared, which arrives as nil.
type UpdateTeam struct {
	Name        validation.Sometimes[string]  `json:"name"`
	Description validation.Sometimes[*string] `json:"description"`
}

func (f *UpdateTeam) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Max(10000)),
	)
}

// Index lists the teams the caller can see.
func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	role, err := workspace.RoleOf(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	teams, err := workspace.TeamsFor(r, user, role)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(teams)
}

// Store creates a team with the caller as its lead. Any member of the
// workspace may do this.
func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreTeam]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	team := models.Team{
		WorkspaceID: workspace.ID,
		Name:        form.Name,
		TeamCode:    form.TeamCode,
		Description: models.SanitizeDescription(form.Description),
		CreatedByID: &user.ID,
	}

	members := map[uuid.UUID]db.Values{}
	for _, id := range form.MemberIDs {
		members[id] = db.Values{"role": models.TeamRoleMember}
	}
	members[user.ID] = db.Values{"role": models.TeamRoleLead}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		for id := range members {
			role, err := workspace.RoleOf(ctx, id)
			if err != nil {
				return err
			}
			if role == "" {
				return web.Errorf(http.StatusBadRequest, "Every team member must belong to the workspace")
			}
		}

		if err := model.Create(ctx, &team); err != nil {
			return err
		}

		return model.AttachWith(ctx, &team, "members", members)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(team)
}

func Show(r *web.Request) *web.Response {
	_, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(team)
}

func Update(r *web.Request) *web.Response {
	_, team, err := access.Team(r, policies.ManageTeam)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateTeam]()
	if err != nil {
		return web.Fail(err)
	}

	values := db.Values{"name": form.Name}
	if description, sent := form.Description.Get(); sent {
		values["description"] = ""
		if description != nil {
			values["description"] = models.SanitizeDescription(*description)
		}
	}

	if err := model.Update(r, &team, values); err != nil {
		return web.Fail(err)
	}

	return web.JSON(team)
}

// Destroy deletes the team. The database removes everything that belongs to it.
func Destroy(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.DeleteTeam)
	if err != nil {
		return web.Fail(err)
	}

	var files []models.Attachment
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		var err error
		files, err = model.Query[models.Attachment]().
			WhereIn("issue_id", db.Table("issues").WhereEq("team_id", team.ID).Select("id")).
			Get(ctx)
		if err != nil {
			return err
		}

		// The team's issues go with it, and some may be sub-issues of issues
		// that stay, whose progress then changes.
		parents, err := db.Table("issues").
			WhereEq("team_id", team.ID).
			WhereNotNull("parent_issue_id").
			Pluck[uuid.UUID](ctx, "parent_issue_id")
		if err != nil {
			return err
		}
		if err := model.Delete(ctx, &team); err != nil {
			return err
		}
		for _, parent := range parents {
			if err := models.RecalculateProgress(ctx, &parent); err != nil {
				return err
			}
		}

		return nil
	})
	if err != nil {
		return web.Fail(err)
	}
	models.DeleteAttachmentFiles(r, files)

	return web.NoContent()
}
