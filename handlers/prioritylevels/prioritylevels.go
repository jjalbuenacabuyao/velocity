package prioritylevels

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

type StorePriorityLevel struct {
	Name  string `json:"name"`
	Order string `json:"order"`
	Icon  string `json:"icon"`
	Color string `json:"color"`
}

func (f *StorePriorityLevel) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Order, rule.Required, rule.Max(255)),
		rule.Field(&f.Icon, rule.Required, rule.Max(255)),
		rule.Field(&f.Color, rule.Required, rule.Max(255)),
	)
}

type UpdatePriorityLevel struct {
	Name  validation.Sometimes[string] `json:"name"`
	Order validation.Sometimes[string] `json:"order"`
	Icon  validation.Sometimes[string] `json:"icon"`
	Color validation.Sometimes[string] `json:"color"`
}

func (f *UpdatePriorityLevel) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Order, rule.Required, rule.Max(255)),
		rule.Field(&f.Icon, rule.Required, rule.Max(255)),
		rule.Field(&f.Color, rule.Required, rule.Max(255)),
	)
}

// Index lists the workspace's priority level records, in their set order.
func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	priorityLevels, err := model.Related[models.PriorityLevel](&workspace, "priority_levels").OrderBy("sort_order").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(priorityLevels)
}

func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StorePriorityLevel]()
	if err != nil {
		return web.Fail(err)
	}

	priorityLevel := models.PriorityLevel{
		WorkspaceID: workspace.ID,
		CreatedByID: &r.User[models.User]().ID,
		Name:        form.Name,
		Order:       form.Order,
		Icon:        form.Icon,
		Color:       form.Color,
	}
	if err := model.Create(r, &priorityLevel); err != nil {
		return web.Fail(err)
	}

	return web.Created(priorityLevel)
}

func Update(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	priorityLevel, err := model.Related[models.PriorityLevel](&workspace, "priority_levels").FromRoute(r, "priorityLevel")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdatePriorityLevel]()
	if err != nil {
		return web.Fail(err)
	}

	err = model.Update(r, &priorityLevel, db.Values{
		"name":       form.Name,
		"sort_order": form.Order,
		"icon":       form.Icon,
		"color":      form.Color,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(priorityLevel)
}

func Destroy(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	priorityLevel, err := model.Related[models.PriorityLevel](&workspace, "priority_levels").FromRoute(r, "priorityLevel")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &priorityLevel); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
