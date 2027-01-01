package projectupdates

import (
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

var healths = rule.In(models.HealthOnTrack, models.HealthAtRisk, models.HealthOffTrack)

// StoreUpdate may come without text: the health alone says something.
type StoreUpdate struct {
	Health  models.ProjectHealth `json:"health"`
	Content string               `json:"content"`
}

func (f *StoreUpdate) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Health, rule.Required, healths),
		rule.Field(&f.Content, rule.Max(50000)),
	)
}

type UpdateUpdate struct {
	Health  validation.Sometimes[models.ProjectHealth] `json:"health"`
	Content validation.Sometimes[string]               `json:"content"`
}

func (f *UpdateUpdate) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Health, rule.Required, healths),
		rule.Field(&f.Content, rule.Max(50000)),
	)
}

type update struct {
	models.ProjectUpdate
	CreatedBy models.Author `json:"createdBy"`
}

// Index lists the project's updates, the latest first. Like the project, every
// member may read them.
func Index(r *web.Request) *web.Response {
	_, project, err := access.Project(r)
	if err != nil {
		return web.Fail(err)
	}

	records, err := model.Related[models.ProjectUpdate](&project, "updates").
		OrderByDesc("created_at").
		OrderByDesc("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}
	described, err := describe(r, records)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described)
}

func Store(r *web.Request) *web.Response {
	_, project, err := access.ManagedProject(r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreUpdate]()
	if err != nil {
		return web.Fail(err)
	}

	record := models.ProjectUpdate{
		ProjectID:   project.ID,
		CreatedByID: &r.User[models.User]().ID,
		Health:      form.Health,
		Content:     models.SanitizeRichText(form.Content),
	}
	if err := model.Create(r, &record); err != nil {
		return web.Fail(err)
	}

	return respond(r, record, web.Created)
}

func Update(r *web.Request) *web.Response {
	_, project, err := access.Project(r)
	if err != nil {
		return web.Fail(err)
	}
	record, err := model.Related[models.ProjectUpdate](&project, "updates").FromRoute(r, "update")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, policies.EditProjectUpdate(&record)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateUpdate]()
	if err != nil {
		return web.Fail(err)
	}

	values := db.Values{"health": form.Health}
	if content, ok := form.Content.Get(); ok {
		values["content"] = models.SanitizeRichText(content)
	}
	if err := model.Update(r, &record, values); err != nil {
		return web.Fail(err)
	}

	return respond(r, record, web.JSON)
}

func Destroy(r *web.Request) *web.Response {
	workspace, project, err := access.Project(r)
	if err != nil {
		return web.Fail(err)
	}
	record, err := model.Related[models.ProjectUpdate](&project, "updates").FromRoute(r, "update")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, policies.DeleteProjectUpdate(&workspace, &project, &record)); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &record); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

func respond(r *web.Request, record models.ProjectUpdate, with func(any) *web.Response) *web.Response {
	described, err := describe(r, []models.ProjectUpdate{record})
	if err != nil {
		return web.Fail(err)
	}

	return with(described[0])
}

func describe(r *web.Request, records []models.ProjectUpdate) ([]update, error) {
	ids := make([]*uuid.UUID, len(records))
	for i, record := range records {
		ids[i] = record.CreatedByID
	}
	authorOf, err := models.Authors(r, ids)
	if err != nil {
		return nil, err
	}

	described := make([]update, len(records))
	for i, record := range records {
		described[i] = update{ProjectUpdate: record, CreatedBy: authorOf(record.CreatedByID)}
	}

	return described, nil
}
