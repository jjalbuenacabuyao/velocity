package tags

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

type StoreTag struct {
	Name  string `json:"name"`
	Color string `json:"color"`
}

func (f *StoreTag) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Color, rule.Required, rule.Max(255)),
	)
}

type UpdateTag struct {
	Name  validation.Sometimes[string] `json:"name"`
	Color validation.Sometimes[string] `json:"color"`
}

func (f *UpdateTag) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Color, rule.Required, rule.Max(255)),
	)
}

// Index lists the workspace's tag records, oldest first.
func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	tags, err := model.Related[models.Tag](&workspace, "tags").OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(tags)
}

func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreTag]()
	if err != nil {
		return web.Fail(err)
	}

	tag := models.Tag{
		WorkspaceID: workspace.ID,
		CreatedByID: &r.User[models.User]().ID,
		Name:        form.Name,
		Color:       form.Color,
	}
	if err := model.Create(r, &tag); err != nil {
		return web.Fail(err)
	}

	return web.Created(tag)
}

func Update(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	tag, err := model.Related[models.Tag](&workspace, "tags").FromRoute(r, "tag")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateTag]()
	if err != nil {
		return web.Fail(err)
	}

	err = model.Update(r, &tag, db.Values{
		"name":  form.Name,
		"color": form.Color,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(tag)
}

func Destroy(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	tag, err := model.Related[models.Tag](&workspace, "tags").FromRoute(r, "tag")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &tag); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
