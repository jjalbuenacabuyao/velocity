// Package teamviews is a team's saved views of its issues and sprints.
package teamviews

import (
	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

type StoreView struct {
	Name      string `json:"name"`
	Type      string `json:"type"`
	Payload   string `json:"payload"`
	IsPrivate bool   `json:"isPrivate"`
}

func (f *StoreView) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Type, rule.Required, rule.In(models.ViewIssues, models.ViewSprints)),
		rule.Field(&f.Payload, rule.Required, rule.JSON, rule.Max(20000)),
	)
}

type UpdateView struct {
	Name      validation.Sometimes[string] `json:"name"`
	Payload   validation.Sometimes[string] `json:"payload"`
	IsPrivate validation.Sometimes[bool]   `json:"isPrivate"`
}

func (f *UpdateView) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Payload, rule.Required, rule.JSON, rule.Max(20000)),
	)
}

// Index lists the team's shared views and the user's private ones.
func Index(r *web.Request) *web.Response {
	_, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	query := model.Query[models.View]().
		WhereEq("team_id", team.ID).
		WhereGroup(func(q *model.Builder[models.View]) *model.Builder[models.View] {
			return q.WhereEq("is_private", false).OrWhereEq("created_by_id", user.ID)
		})
	if kind := r.URL.Query().Get("type"); kind != "" {
		query = query.WhereEq("type", kind)
	}

	views, err := query.OrderBy("created_at").OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(views)
}

func Store(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreView]()
	if err != nil {
		return web.Fail(err)
	}

	view := models.View{
		WorkspaceID: workspace.ID,
		TeamID:      &team.ID,
		CreatedByID: r.User[models.User]().ID,
		Name:        form.Name,
		Type:        form.Type,
		Payload:     form.Payload,
		IsPrivate:   form.IsPrivate,
	}
	if err := model.Create(r, &view); err != nil {
		return web.Fail(err)
	}

	return web.Created(view)
}

func Update(r *web.Request) *web.Response {
	view, err := own(r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateView]()
	if err != nil {
		return web.Fail(err)
	}

	err = model.Update(r, &view, db.Values{
		"name":       form.Name,
		"payload":    form.Payload,
		"is_private": form.IsPrivate,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(view)
}

func Destroy(r *web.Request) *web.Response {
	view, err := own(r)
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &view); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// own returns the view in the route if it's this team's and the user made it.
func own(r *web.Request) (models.View, error) {
	var none models.View

	_, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return none, err
	}

	view, err := model.Query[models.View]().WhereEq("team_id", team.ID).FromRoute(r, "view")
	if err != nil {
		return none, err
	}

	return view, auth.Authorize(r, policies.OwnView(&view))
}
