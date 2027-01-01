package projectmilestones

import (
	"context"
	"net/http"
	"uuid"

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

// maxMilestones is how many a project may have.
const maxMilestones = 100

type StoreMilestone struct {
	Name    string  `json:"name"`
	DueDate *string `json:"dueDate"`
}

func (f *StoreMilestone) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
	)
}

type UpdateMilestone struct {
	Name    validation.Sometimes[string]  `json:"name"`
	DueDate validation.Sometimes[*string] `json:"dueDate"`
}

func (f *UpdateMilestone) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
	)
}

type milestone struct {
	models.ProjectMilestone
	models.Progress
}

// All lists the milestones of all the workspace's projects, without how far
// each has come.
func All(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	projectIDs, err := model.Related[models.Project](&workspace, "projects").Pluck[uuid.UUID](r, "id")
	if err != nil {
		return web.Fail(err)
	}
	milestones, err := models.MilestonesOf(r, projectIDs)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(milestones)
}

func Index(r *web.Request) *web.Response {
	workspace, project, err := access.Project(r)
	if err != nil {
		return web.Fail(err)
	}

	milestones, err := models.MilestonesOf(r, []uuid.UUID{project.ID})
	if err != nil {
		return web.Fail(err)
	}
	described, err := describe(r, &workspace, milestones)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described)
}

func Store(r *web.Request) *web.Response {
	workspace, project, err := access.ManagedProject(r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreMilestone]()
	if err != nil {
		return web.Fail(err)
	}

	due, valid := models.ParseDate(form.DueDate)
	if !valid {
		return web.Abortf(http.StatusBadRequest, "Invalid date")
	}

	record := models.ProjectMilestone{ProjectID: project.ID, Name: form.Name, DueDate: due}
	err = change(r, &workspace, &project, func(ctx context.Context) error {
		count, err := model.Related[models.ProjectMilestone](&project, "milestones").Count(ctx)
		if err != nil {
			return err
		}
		if count >= maxMilestones {
			return web.Errorf(http.StatusConflict, "A project can have up to %d milestones", maxMilestones)
		}

		return model.Create(ctx, &record)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(milestone{ProjectMilestone: record})
}

func Update(r *web.Request) *web.Response {
	workspace, project, err := access.ManagedProject(r)
	if err != nil {
		return web.Fail(err)
	}
	record, err := model.Related[models.ProjectMilestone](&project, "milestones").FromRoute(r, "milestone")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateMilestone]()
	if err != nil {
		return web.Fail(err)
	}

	values := db.Values{"name": form.Name}
	if value, ok := form.DueDate.Get(); ok {
		due, valid := models.ParseDate(value)
		if !valid {
			return web.Abortf(http.StatusBadRequest, "Invalid date")
		}
		values["due_date"] = due
	}
	if err := model.Update(r, &record, values); err != nil {
		return web.Fail(err)
	}

	described, err := describe(r, &workspace, []models.ProjectMilestone{record})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described[0])
}

func Destroy(r *web.Request) *web.Response {
	workspace, project, err := access.ManagedProject(r)
	if err != nil {
		return web.Fail(err)
	}
	record, err := model.Related[models.ProjectMilestone](&project, "milestones").FromRoute(r, "milestone")
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	err = change(r, &workspace, &project, func(ctx context.Context) error {
		if err := record.TakeFromIssues(ctx, user); err != nil {
			return err
		}

		return model.Delete(ctx, &record)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// change runs in a transaction with the workspace locked, if the project is
// still there and the user may still change it.
func change(r *web.Request, workspace *models.Workspace, project *models.Project, work func(context.Context) error) error {
	err := db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		current, err := model.Related[models.Project](workspace, "projects").Find(ctx, project.ID)
		if err != nil {
			return err
		}
		if err := auth.Authorize(ctx, policies.ManageProject(workspace, &current)); err != nil {
			return err
		}

		return work(ctx)
	})
	if db.IsNotFound(err) {
		return web.Errorf(http.StatusNotFound, "That project is gone")
	}

	return err
}

func describe(r *web.Request, workspace *models.Workspace, records []models.ProjectMilestone) ([]milestone, error) {
	visibility, err := workspace.VisibilityOf(r, r.User[models.User]())
	if err != nil {
		return nil, err
	}
	ids := make([]uuid.UUID, len(records))
	for i, record := range records {
		ids[i] = record.ID
	}
	progress, err := models.ProgressBy(r, "milestone_id", ids, visibility)
	if err != nil {
		return nil, err
	}

	described := make([]milestone, len(records))
	for i, record := range records {
		described[i] = milestone{ProjectMilestone: record, Progress: progress[record.ID]}
	}

	return described, nil
}
