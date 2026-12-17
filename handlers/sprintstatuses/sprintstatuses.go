package sprintstatuses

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

type StoreSprintStatus struct {
	Name             string                  `json:"name"`
	Order            string                  `json:"order"`
	Color            string                  `json:"color"`
	SprintStatusType models.SprintStatusType `json:"sprintStatusType"`
}

func (f *StoreSprintStatus) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Order, rule.Required, rule.Max(255)),
		rule.Field(&f.Color, rule.Required, rule.Max(255)),
		rule.Field(&f.SprintStatusType, rule.Between(int(models.SprintDraft), int(models.SprintDone))),
	)
}

type UpdateSprintStatus struct {
	Name  validation.Sometimes[string] `json:"name"`
	Order validation.Sometimes[string] `json:"order"`
	Color validation.Sometimes[string] `json:"color"`
}

func (f *UpdateSprintStatus) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Order, rule.Required, rule.Max(255)),
		rule.Field(&f.Color, rule.Required, rule.Max(255)),
	)
}

// Index lists the workspace's sprint status records, in their set order.
func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	sprintStatuses, err := model.Related[models.SprintStatus](&workspace, "sprint_statuses").OrderBy("sort_order").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(sprintStatuses)
}

func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreSprintStatus]()
	if err != nil {
		return web.Fail(err)
	}

	sprintStatus := models.SprintStatus{
		WorkspaceID:      workspace.ID,
		CreatedByID:      &r.User[models.User]().ID,
		Name:             form.Name,
		Order:            form.Order,
		Color:            form.Color,
		SprintStatusType: form.SprintStatusType,
	}
	if err := model.Create(r, &sprintStatus); err != nil {
		return web.Fail(err)
	}

	return web.Created(sprintStatus)
}

func Update(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	sprintStatus, err := model.Related[models.SprintStatus](&workspace, "sprint_statuses").FromRoute(r, "sprintStatus")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateSprintStatus]()
	if err != nil {
		return web.Fail(err)
	}

	err = model.Update(r, &sprintStatus, db.Values{
		"name":       form.Name,
		"sort_order": form.Order,
		"color":      form.Color,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(sprintStatus)
}

func Destroy(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	sprintStatus, err := model.Related[models.SprintStatus](&workspace, "sprint_statuses").FromRoute(r, "sprintStatus")
	if err != nil {
		return web.Fail(err)
	}

	// Under the lock, no sprint can move into the status while it's deleted.
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		used, err := db.Table("sprints").WhereEq("sprint_status_id", sprintStatus.ID).Exists(ctx)
		if err != nil {
			return err
		}
		if used {
			return web.Errorf(http.StatusConflict, "Sprints still have this status. Move them to another one first; some may be other people's drafts.")
		}

		return model.Delete(ctx, &sprintStatus)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
