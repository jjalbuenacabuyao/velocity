package customfields

import (
	"context"
	"net/http"
	"strings"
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

const maxOptions = 100

// Option is one of a select's values, in the order they are sent. One with an
// ID is an option the field already has.
type Option struct {
	ID    *uuid.UUID `json:"id"`
	Name  string     `json:"name"`
	Color string     `json:"color"`
}

func (o *Option) Rules() validation.Rules {
	return validation.For(o,
		rule.Field(&o.Name, rule.Required, rule.Max(255)),
		rule.Field(&o.Color, rule.Required, rule.Max(255)),
	)
}

type StoreField struct {
	Name    string                 `json:"name"`
	Type    models.CustomFieldType `json:"type"`
	Order   string                 `json:"order"`
	Options []Option               `json:"options"`
}

func (f *StoreField) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Type, rule.Required, rule.In(
			models.FieldText, models.FieldNumber, models.FieldDate, models.FieldSelect, models.FieldCheckbox,
		)),
		rule.Field(&f.Order, rule.Required, rule.Max(255)),
		rule.Field(&f.Options, rule.Max(maxOptions)),
	)
}

// UpdateField leaves the type out: the values the issues have are of that type.
// Options replaces all of them, and an option that isn't sent is taken off the
// issues that have it.
type UpdateField struct {
	Name    validation.Sometimes[string]   `json:"name"`
	Order   validation.Sometimes[string]   `json:"order"`
	Options validation.Sometimes[[]Option] `json:"options"`
}

func (f *UpdateField) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Order, rule.Required, rule.Max(255)),
		rule.Field(&f.Options, rule.Max(maxOptions)),
	)
}

func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	fields, err := workspace.FieldsWithOptions(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(fields)
}

func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreField]()
	if err != nil {
		return web.Fail(err)
	}

	field := models.CustomField{
		WorkspaceID: workspace.ID,
		Name:        strings.TrimSpace(form.Name),
		Type:        form.Type,
		Order:       form.Order,
	}
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		count, err := model.Related[models.CustomField](&workspace, "custom_fields").Count(ctx)
		if err != nil {
			return err
		}
		if count >= models.MaxCustomFields {
			return web.Errorf(http.StatusConflict, "A workspace can have up to %d custom fields", models.MaxCustomFields)
		}
		if err := model.Create(ctx, &field); err != nil {
			return err
		}

		return replaceOptions(ctx, &field, form.Options)
	})
	if err != nil {
		return web.Fail(err)
	}

	return respond(r, &workspace, field.ID, web.Created)
}

func Update(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}
	field, err := model.Related[models.CustomField](&workspace, "custom_fields").FromRoute(r, "customField")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateField]()
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		err := model.Update(ctx, &field, db.Values{"name": form.Name, "sort_order": form.Order})
		if err != nil {
			return err
		}
		if options, ok := form.Options.Get(); ok {
			return replaceOptions(ctx, &field, options)
		}

		return nil
	})
	if err != nil {
		return web.Fail(err)
	}

	return respond(r, &workspace, field.ID, web.JSON)
}

// Destroy deletes the field along with the values the issues have for it.
func Destroy(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}
	field, err := model.Related[models.CustomField](&workspace, "custom_fields").FromRoute(r, "customField")
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		return model.Delete(ctx, &field)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

func replaceOptions(ctx context.Context, field *models.CustomField, sent []Option) error {
	if field.Type != models.FieldSelect {
		if len(sent) > 0 {
			return web.Errorf(http.StatusBadRequest, "Only a select has options")
		}

		return nil
	}
	if len(sent) == 0 {
		return web.Errorf(http.StatusBadRequest, "A select needs at least one option")
	}

	current, err := model.Related[models.CustomFieldOption](field, "options").Get(ctx)
	if err != nil {
		return err
	}
	dropped := make(map[uuid.UUID]models.CustomFieldOption, len(current))
	for _, option := range current {
		dropped[option.ID] = option
	}

	for i, option := range sent {
		name := strings.TrimSpace(option.Name)
		if option.ID == nil {
			err := model.Create(ctx, &models.CustomFieldOption{
				CustomFieldID: field.ID, Name: name, Color: option.Color, Position: i,
			})
			if err != nil {
				return err
			}

			continue
		}

		existing, ok := dropped[*option.ID]
		if !ok {
			return web.Errorf(http.StatusBadRequest, "Invalid option")
		}
		delete(dropped, existing.ID)
		err := model.Update(ctx, &existing, db.Values{"name": name, "color": option.Color, "position": i})
		if err != nil {
			return err
		}
	}

	for _, option := range dropped {
		if err := model.Delete(ctx, &option); err != nil {
			return err
		}
	}

	return nil
}

func respond(r *web.Request, workspace *models.Workspace, id uuid.UUID, with func(any) *web.Response) *web.Response {
	fields, err := workspace.FieldsWithOptions(r)
	if err != nil {
		return web.Fail(err)
	}
	for _, field := range fields {
		if field.ID == id {
			return with(field)
		}
	}

	return web.Abort(http.StatusNotFound)
}
