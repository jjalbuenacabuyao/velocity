package issuetemplates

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

const maxTemplates = 100

// SaveTemplate is the whole template, whether it is a new one or takes the
// place of one there is.
type SaveTemplate struct {
	Name            string      `json:"name"`
	Title           string      `json:"title"`
	Description     string      `json:"description"`
	StatusID        *uuid.UUID  `json:"statusId"`
	PriorityLevelID *uuid.UUID  `json:"priorityLevelId"`
	AssigneeID      *uuid.UUID  `json:"assigneeId"`
	TagIDs          []uuid.UUID `json:"tagIds"`
}

func (f *SaveTemplate) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Title, rule.Max(255)),
		rule.Field(&f.Description, rule.Max(100000)),
		rule.Field(&f.TagIDs, rule.Max(100)),
	)
}

func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	templates, err := model.Related[models.IssueTemplate](&workspace, "issue_templates").
		OrderByRaw("lower(name)").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}
	described, err := workspace.DescribeTemplates(r, templates)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described)
}

func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[SaveTemplate]()
	if err != nil {
		return web.Fail(err)
	}

	template := models.IssueTemplate{WorkspaceID: workspace.ID}
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		count, err := model.Related[models.IssueTemplate](&workspace, "issue_templates").Count(ctx)
		if err != nil {
			return err
		}
		if count >= maxTemplates {
			return web.Errorf(http.StatusConflict, "A workspace can have up to %d templates", maxTemplates)
		}
		if err := check(ctx, &workspace, form); err != nil {
			return err
		}

		template.Name = form.Name
		template.Title = form.Title
		template.Description = models.SanitizeRichText(form.Description)
		template.StatusID = form.StatusID
		template.PriorityLevelID = form.PriorityLevelID
		template.AssigneeID = form.AssigneeID
		if err := model.Create(ctx, &template); err != nil {
			return err
		}
		_, err = model.Sync(ctx, &template, "tags", form.TagIDs)

		return err
	})
	if err != nil {
		return web.Fail(err)
	}

	return respond(r, &workspace, template, web.Created)
}

func Update(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}
	template, err := model.Related[models.IssueTemplate](&workspace, "issue_templates").FromRoute(r, "issueTemplate")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[SaveTemplate]()
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		if err := check(ctx, &workspace, form); err != nil {
			return err
		}

		err := model.Update(ctx, &template, db.Values{
			"name":              form.Name,
			"title":             form.Title,
			"description":       models.SanitizeRichText(form.Description),
			"status_id":         form.StatusID,
			"priority_level_id": form.PriorityLevelID,
			"assignee_id":       form.AssigneeID,
		})
		if err != nil {
			return err
		}
		_, err = model.Sync(ctx, &template, "tags", form.TagIDs)

		return err
	})
	if err != nil {
		return web.Fail(err)
	}

	return respond(r, &workspace, template, web.JSON)
}

func Destroy(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ManageWorkspace)
	if err != nil {
		return web.Fail(err)
	}
	template, err := model.Related[models.IssueTemplate](&workspace, "issue_templates").FromRoute(r, "issueTemplate")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &template); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// check makes sure that what the template refers to is the workspace's own.
func check(ctx context.Context, workspace *models.Workspace, form SaveTemplate) error {
	if form.StatusID != nil {
		_, err := model.Related[models.Status](workspace, "statuses").Find(ctx, *form.StatusID)
		if err != nil {
			return orInvalid(err, "status")
		}
	}
	if form.PriorityLevelID != nil {
		_, err := model.Related[models.PriorityLevel](workspace, "priority_levels").Find(ctx, *form.PriorityLevelID)
		if err != nil {
			return orInvalid(err, "priority")
		}
	}
	if form.AssigneeID != nil {
		_, err := model.Related[models.WorkspaceUser](workspace, "members").Find(ctx, *form.AssigneeID)
		if err != nil {
			return orInvalid(err, "assignee")
		}
	}
	for _, id := range form.TagIDs {
		if _, err := model.Related[models.Tag](workspace, "tags").Find(ctx, id); err != nil {
			return orInvalid(err, "tag")
		}
	}

	return nil
}

func orInvalid(err error, what string) error {
	if db.IsNotFound(err) {
		return web.Errorf(http.StatusBadRequest, "Invalid %s", what)
	}

	return err
}

func respond(r *web.Request, workspace *models.Workspace, template models.IssueTemplate, with func(any) *web.Response) *web.Response {
	described, err := workspace.DescribeTemplates(r, []models.IssueTemplate{template})
	if err != nil {
		return web.Fail(err)
	}

	return with(described[0])
}
