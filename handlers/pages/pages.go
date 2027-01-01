package pages

import (
	"cmp"
	"context"
	"net/http"
	"time"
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

const untitled = "Untitled"

var editors = rule.In(models.PageEditorsEveryone, models.PageEditorsCreator)

type StorePage struct {
	Title      string             `json:"title"`
	Content    string             `json:"content"`
	EditableBy models.PageEditors `json:"editableBy"`
}

func (f *StorePage) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Max(255)),
		rule.Field(&f.EditableBy, editors),
	)
}

// UpdatePage changes only the fields the request sends. An empty string arrives
// as null, so both fields have to be able to hold it.
type UpdatePage struct {
	Title   validation.Sometimes[*string] `json:"title"`
	Content validation.Sometimes[*string] `json:"content"`
}

func (f *UpdatePage) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Title, rule.Max(255)))
}

type UpdatePageEditors struct {
	EditableBy models.PageEditors `json:"editableBy"`
}

func (f *UpdatePageEditors) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.EditableBy, rule.Required, editors))
}

type summary struct {
	ID          uuid.UUID          `json:"id"`
	TeamID      *uuid.UUID         `json:"teamId"`
	CreatedByID *uuid.UUID         `json:"createdById"`
	UpdatedByID *uuid.UUID         `json:"updatedById"`
	Title       string             `json:"title"`
	EditableBy  models.PageEditors `json:"editableBy"`
	CreatedAt   time.Time          `json:"createdAt"`
	UpdatedAt   time.Time          `json:"updatedAt"`
	CreatedBy   models.Author      `json:"createdBy"`
	UpdatedBy   *models.Author     `json:"updatedBy,omitzero"`
}

type page struct {
	summary
	WorkspaceID uuid.UUID `json:"workspaceId"`
	Content     string    `json:"content"`
}

func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	return List(r, model.Related[models.Page](&workspace, "pages").WhereNull("team_id"))
}

func Show(r *web.Request) *web.Response {
	_, record, err := access.Page(r, policies.ViewPage)
	if err != nil {
		return web.Fail(err)
	}

	return Respond(r, record, web.JSON)
}

func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	return Create(r, &workspace, nil)
}

func Update(r *web.Request) *web.Response {
	_, record, err := access.Page(r, policies.EditPage)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdatePage]()
	if err != nil {
		return web.Fail(err)
	}

	values := db.Values{}
	if title, sent := form.Title.Get(); sent {
		values["title"] = cmp.Or(text(title), untitled)
	}
	if content, sent := form.Content.Get(); sent {
		values["content"] = models.SanitizeRichText(text(content))
	}
	if len(values) == 0 {
		return web.Abortf(http.StatusBadRequest, "Nothing to change")
	}

	if err := record.Edit(r, r.User[models.User]().ID, values); err != nil {
		if db.IsNotFound(err) {
			return web.Abort(http.StatusNotFound)
		}

		return web.Fail(err)
	}

	return Respond(r, record, web.JSON)
}

// UpdateEditors changes who may edit the page. That isn't an edit, so the page
// keeps the time and the author of its last one.
func UpdateEditors(r *web.Request) *web.Response {
	_, record, err := access.Page(r, policies.ManagePage)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdatePageEditors]()
	if err != nil {
		return web.Fail(err)
	}

	_, err = db.Table("pages").WhereEq("id", record.ID).Update(r, db.Values{"editable_by": form.EditableBy})
	if err != nil {
		return web.Fail(err)
	}
	record.EditableBy = form.EditableBy

	return Respond(r, record, web.JSON)
}

func Destroy(r *web.Request) *web.Response {
	workspace, record, err := access.Page(r, policies.ManagePage)
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		if err := record.Trash(ctx, r.User[models.User]()); err != nil {
			return err
		}

		return model.Delete(ctx, &record)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// List answers with the pages the query finds, the latest edit first. The
// caller has checked that the user may see them.
func List(r *web.Request, query *model.Builder[models.Page]) *web.Response {
	records, err := query.
		Select("id", "team_id", "created_by_id", "updated_by_id", "title", "editable_by", "created_at", "updated_at").
		OrderByDesc("updated_at").
		OrderByDesc("id").
		Get[models.Page](r)
	if err != nil {
		return web.Fail(err)
	}

	authorOf, err := authors(r, records...)
	if err != nil {
		return web.Fail(err)
	}

	summaries := make([]summary, len(records))
	for i, record := range records {
		summaries[i] = summarize(record, authorOf)
	}

	return web.JSON(summaries)
}

// Create adds the request's page to the workspace, or to the team if there is
// one. The caller has checked that the user may write there.
func Create(r *web.Request, workspace *models.Workspace, teamID *uuid.UUID) *web.Response {
	form, err := r.Validate[StorePage]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	record := models.Page{
		WorkspaceID: workspace.ID,
		TeamID:      teamID,
		CreatedByID: &user.ID,
		Title:       cmp.Or(form.Title, untitled),
		Content:     models.SanitizeRichText(form.Content),
		EditableBy:  cmp.Or(form.EditableBy, models.PageEditorsEveryone),
	}
	if err := record.Create(r); err != nil {
		return web.Fail(err)
	}

	return Respond(r, record, web.Created)
}

// Respond answers with the whole page.
func Respond(r *web.Request, record models.Page, with func(any) *web.Response) *web.Response {
	authorOf, err := authors(r, record)
	if err != nil {
		return web.Fail(err)
	}

	return with(page{
		summary:     summarize(record, authorOf),
		WorkspaceID: record.WorkspaceID,
		Content:     record.Content,
	})
}

func authors(r *web.Request, records ...models.Page) (func(*uuid.UUID) models.Author, error) {
	ids := make([]*uuid.UUID, 0, 2*len(records))
	for _, record := range records {
		ids = append(ids, record.CreatedByID, record.UpdatedByID)
	}

	return models.Authors(r, ids)
}

func summarize(record models.Page, authorOf func(*uuid.UUID) models.Author) summary {
	result := summary{
		ID:          record.ID,
		TeamID:      record.TeamID,
		CreatedByID: record.CreatedByID,
		UpdatedByID: record.UpdatedByID,
		Title:       record.Title,
		EditableBy:  record.EditableBy,
		CreatedAt:   record.CreatedAt,
		UpdatedAt:   record.UpdatedAt,
		CreatedBy:   authorOf(record.CreatedByID),
	}
	if record.UpdatedByID != nil {
		editor := authorOf(record.UpdatedByID)
		result.UpdatedBy = &editor
	}

	return result
}

func text(value *string) string {
	if value == nil {
		return ""
	}

	return *value
}
