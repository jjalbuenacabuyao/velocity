package workspaces

import (
	"context"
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

type StoreWorkspace struct {
	Name        string `json:"name"`
	Description string `json:"description"`
}

func (f *StoreWorkspace) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Max(10000)),
	)
}

// UpdateWorkspace takes a cleared description as nil.
type UpdateWorkspace struct {
	Name        validation.Sometimes[string]  `json:"name"`
	Description validation.Sometimes[*string] `json:"description"`
}

func (f *UpdateWorkspace) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Max(10000)),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreWorkspace]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	workspace := models.Workspace{
		Name:        form.Name,
		Description: form.Description,
		CreatedByID: &user.ID,
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Create(ctx, &workspace); err != nil {
			return err
		}

		admin := map[uuid.UUID]db.Values{user.ID: {"role": models.RoleAdmin}}
		if err := model.AttachWith(ctx, &workspace, admin, "members"); err != nil {
			return err
		}

		return models.CreateWorkspaceDefaults(ctx, workspace.ID, user.ID)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(workspace)
}

func Show(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(workspace)
}

func Update(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateWorkspace]()
	if err != nil {
		return web.Fail(err)
	}

	values := db.Values{"name": form.Name}
	if description, sent := form.Description.Get(); sent {
		values["description"] = ""
		if description != nil {
			values["description"] = *description
		}
	}

	err = model.Update(r, &workspace, values)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(workspace)
}

func Destroy(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	var files []models.Attachment
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		var err error
		files, err = workspace.Purge(ctx)

		return err
	})
	if err != nil {
		return web.Fail(err)
	}
	models.DeleteAttachmentFiles(r, files)

	return web.NoContent()
}
