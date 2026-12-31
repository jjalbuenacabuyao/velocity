package scrumtasks

import (
	"cmp"
	"context"
	"net/http"
	"slices"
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

type StoreScrumTask struct {
	Title       string      `json:"title"`
	Description string      `json:"description"`
	StartsAt    time.Time   `json:"startsAt"`
	EndsAt      time.Time   `json:"endsAt"`
	IsAllDay    bool        `json:"isAllDay"`
	IsDone      bool        `json:"isDone"`
	Color       string      `json:"color"`
	IsFree      bool        `json:"isFree"`
	IssueIDs    []uuid.UUID `json:"issueIds"`
}

func (f *StoreScrumTask) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.StartsAt, rule.Required),
		rule.Field(&f.EndsAt, rule.Required),
		rule.Field(&f.Color, rule.Max(255)),
		rule.Field(&f.IssueIDs, rule.Max(50)),
	)
}

// UpdateScrumTask changes only the fields the request sends. An empty
// description arrives as null.
type UpdateScrumTask struct {
	Title       validation.Sometimes[string]      `json:"title"`
	Description validation.Sometimes[*string]     `json:"description"`
	StartsAt    validation.Sometimes[time.Time]   `json:"startsAt"`
	EndsAt      validation.Sometimes[time.Time]   `json:"endsAt"`
	IsAllDay    validation.Sometimes[bool]        `json:"isAllDay"`
	IsDone      validation.Sometimes[bool]        `json:"isDone"`
	Color       validation.Sometimes[string]      `json:"color"`
	IsFree      validation.Sometimes[bool]        `json:"isFree"`
	IssueIDs    validation.Sometimes[[]uuid.UUID] `json:"issueIds"`
}

func (f *UpdateScrumTask) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.StartsAt, rule.Required),
		rule.Field(&f.EndsAt, rule.Required),
		rule.Field(&f.Color, rule.Required, rule.Max(255)),
		rule.Field(&f.IssueIDs, rule.Max(50)),
	)
}

func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreScrumTask]()
	if err != nil {
		return web.Fail(err)
	}
	if err := checkTimes(form.StartsAt.UTC(), form.EndsAt.UTC(), form.IsAllDay); err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	task := models.ScrumTask{
		WorkspaceID: workspace.ID,
		UserID:      user.ID,
		Title:       form.Title,
		Description: models.SanitizeRichText(form.Description),
		StartsAt:    form.StartsAt.UTC(),
		EndsAt:      form.EndsAt.UTC(),
		IsAllDay:    form.IsAllDay,
		IsDone:      form.IsDone,
		Color:       cmp.Or(form.Color, "blue"),
		IsFree:      form.IsFree,
	}
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Create(ctx, &task); err != nil {
			return err
		}
		if len(form.IssueIDs) == 0 {
			return nil
		}

		return linkIssues(ctx, &workspace, user, &task, form.IssueIDs)
	})
	if err != nil {
		return web.Fail(err)
	}

	return respond(r, &workspace, task, web.Created)
}

func Update(r *web.Request) *web.Response {
	workspace, task, err := access.ScrumTask(r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateScrumTask]()
	if err != nil {
		return web.Fail(err)
	}

	values := db.Values{"title": form.Title, "is_done": form.IsDone, "color": form.Color, "is_free": form.IsFree}
	if description, sent := form.Description.Get(); sent {
		values["description"] = ""
		if description != nil {
			values["description"] = models.SanitizeRichText(*description)
		}
	}
	startsAt, endsAt, isAllDay := task.StartsAt.UTC(), task.EndsAt.UTC(), task.IsAllDay
	if at, sent := form.StartsAt.Get(); sent {
		startsAt = at.UTC()
		values["starts_at"] = startsAt
	}
	if at, sent := form.EndsAt.Get(); sent {
		endsAt = at.UTC()
		values["ends_at"] = endsAt
	}
	if allDay, sent := form.IsAllDay.Get(); sent {
		isAllDay = allDay
		values["is_all_day"] = isAllDay
	}
	if err := checkTimes(startsAt, endsAt, isAllDay); err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Update(ctx, &task, values); err != nil {
			return err
		}

		issueIDs, sent := form.IssueIDs.Get()
		if !sent {
			return nil
		}

		return linkIssues(ctx, &workspace, r.User[models.User](), &task, issueIDs)
	})
	if db.IsNotFound(err) {
		return web.Abort(http.StatusNotFound)
	}
	if err != nil {
		return web.Fail(err)
	}

	return respond(r, &workspace, task, web.JSON)
}

func Destroy(r *web.Request) *web.Response {
	_, task, err := access.ScrumTask(r)
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &task); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

func checkTimes(startsAt, endsAt time.Time, isAllDay bool) error {
	const day = 24 * time.Hour

	switch length := endsAt.Sub(startsAt); {
	case isAllDay:
		if length != day || !startsAt.Truncate(day).Equal(startsAt) {
			return web.Errorf(http.StatusBadRequest, "An all-day task must take one whole day")
		}
	case length <= 0:
		return web.Errorf(http.StatusBadRequest, "A task must end after it starts")
	case length >= models.ScrumTaskLimit:
		return web.Errorf(http.StatusBadRequest, "A task must be shorter than 24 hours")
	}

	return nil
}

// linkIssues makes these the task's issues. Each has to be one the user can see.
// Links to issues they can no longer see stay, as they aren't shown those to
// send back.
func linkIssues(ctx context.Context, workspace *models.Workspace, user *models.User, task *models.ScrumTask, ids []uuid.UUID) error {
	if err := workspace.Lock(ctx); err != nil {
		return err
	}
	visibility, err := workspace.VisibilityOf(ctx, user)
	if err != nil {
		return err
	}

	visible := func(ids []uuid.UUID) ([]uuid.UUID, error) {
		if len(ids) == 0 {
			return nil, nil
		}

		return visibility.Scope(db.Table("issues").WhereEq("issues.workspace_id", workspace.ID).WhereIn("issues.id", ids)).
			Pluck[uuid.UUID](ctx, "issues.id")
	}

	slices.SortFunc(ids, uuid.UUID.Compare)
	ids = slices.Compact(ids)
	found, err := visible(ids)
	if err != nil {
		return err
	}
	if len(found) != len(ids) {
		return web.Errorf(http.StatusBadRequest, "Invalid issue link")
	}

	linked, err := db.Table("issue_scrum_task").WhereEq("scrum_task_id", task.ID).Pluck[uuid.UUID](ctx, "issue_id")
	if err != nil {
		return err
	}
	shown, err := visible(linked)
	if err != nil {
		return err
	}
	for _, id := range linked {
		if !slices.Contains(shown, id) {
			ids = append(ids, id)
		}
	}

	_, err = model.Sync(ctx, task, "issues", ids)

	return err
}

func respond(r *web.Request, workspace *models.Workspace, task models.ScrumTask, with func(any) *web.Response) *web.Response {
	visibility, err := workspace.VisibilityOf(r, r.User[models.User]())
	if err != nil {
		return web.Fail(err)
	}
	described, err := task.Describe(r, visibility)
	if err != nil {
		return web.Fail(err)
	}

	return with(described)
}
