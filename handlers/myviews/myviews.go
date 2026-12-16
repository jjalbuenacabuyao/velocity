// Package myviews is the user's own saved views of "my issues".
package myviews

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
)

type StoreView struct {
	Name    string `json:"name"`
	Type    string `json:"type"`
	Payload string `json:"payload"`
}

func (f *StoreView) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Type, rule.Required, rule.In(models.ViewIssues, models.ViewSprints)),
		rule.Field(&f.Payload, rule.Required, rule.JSON, rule.Max(20000)),
	)
}

type UpdateView struct {
	Name    validation.Sometimes[string] `json:"name"`
	Payload validation.Sometimes[string] `json:"payload"`
}

func (f *UpdateView) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Payload, rule.Required, rule.JSON, rule.Max(20000)),
	)
}

func Index(r *web.Request) *web.Response {
	workspace, _, err := access.WorkspaceQuery(r)
	if err != nil {
		return web.Fail(err)
	}

	query := mine(r, workspace)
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
	workspace, _, err := access.WorkspaceQuery(r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreView]()
	if err != nil {
		return web.Fail(err)
	}

	view := models.View{
		WorkspaceID: workspace.ID,
		CreatedByID: r.User[models.User]().ID,
		Name:        form.Name,
		Type:        form.Type,
		Payload:     form.Payload,
		IsPrivate:   true,
	}
	if err := model.Create(r, &view); err != nil {
		return web.Fail(err)
	}

	return web.Created(view)
}

func Update(r *web.Request) *web.Response {
	workspace, _, err := access.WorkspaceQuery(r)
	if err != nil {
		return web.Fail(err)
	}

	view, err := mine(r, workspace).FromRoute(r, "view")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateView]()
	if err != nil {
		return web.Fail(err)
	}

	err = model.Update(r, &view, db.Values{"name": form.Name, "payload": form.Payload})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(view)
}

func Destroy(r *web.Request) *web.Response {
	workspace, _, err := access.WorkspaceQuery(r)
	if err != nil {
		return web.Fail(err)
	}

	view, err := mine(r, workspace).FromRoute(r, "view")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &view); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// mine is the user's own views in the workspace, which no one else can reach.
func mine(r *web.Request, workspace models.Workspace) *model.Builder[models.View] {
	return model.Query[models.View]().
		WhereEq("workspace_id", workspace.ID).
		WhereEq("created_by_id", r.User[models.User]().ID).
		WhereNull("team_id")
}
