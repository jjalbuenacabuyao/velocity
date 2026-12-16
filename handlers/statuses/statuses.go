package statuses

import (
	"context"
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

type StoreStatus struct {
	Name       string            `json:"name"`
	Order      string            `json:"order"`
	Color      string            `json:"color"`
	StatusType models.StatusType `json:"statusType"`
}

func (f *StoreStatus) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Order, rule.Required, rule.Max(255)),
		rule.Field(&f.Color, rule.Required, rule.Max(255)),
		rule.Field(&f.StatusType, rule.Between(int(models.StatusBacklog), int(models.StatusDuplicate))),
	)
}

type UpdateStatus struct {
	Name  validation.Sometimes[string] `json:"name"`
	Order validation.Sometimes[string] `json:"order"`
	Color validation.Sometimes[string] `json:"color"`
}

func (f *UpdateStatus) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Order, rule.Required, rule.Max(255)),
		rule.Field(&f.Color, rule.Required, rule.Max(255)),
	)
}

// Index lists the workspace's status records, in their set order.
func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	statuses, err := model.Related[models.Status](&workspace, "statuses").OrderBy("sort_order").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(statuses)
}

func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreStatus]()
	if err != nil {
		return web.Fail(err)
	}

	status := models.Status{
		WorkspaceID: workspace.ID,
		CreatedByID: &r.User[models.User]().ID,
		Name:        form.Name,
		Order:       form.Order,
		Color:       form.Color,
		StatusType:  form.StatusType,
	}
	if err := model.Create(r, &status); err != nil {
		return web.Fail(err)
	}

	return web.Created(status)
}

func Update(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	status, err := model.Related[models.Status](&workspace, "statuses").FromRoute(r, "status")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateStatus]()
	if err != nil {
		return web.Fail(err)
	}

	err = model.Update(r, &status, db.Values{
		"name":       form.Name,
		"sort_order": form.Order,
		"color":      form.Color,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(status)
}

func Destroy(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	status, err := model.Related[models.Status](&workspace, "statuses").FromRoute(r, "status")
	if err != nil {
		return web.Fail(err)
	}

	// Under the lock, no issue can move into the status while it's deleted.
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		used, err := db.Table("issues").WhereEq("status_id", status.ID).Exists(ctx)
		if err != nil {
			return err
		}
		if used {
			return web.Errorf(http.StatusConflict, "Issues still have this status. Move them to another one first.")
		}

		return model.Delete(ctx, &status)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
