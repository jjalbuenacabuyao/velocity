package scrumseries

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
	"app/handlers/scrumtasks"
	"app/models"
	"app/policies"
)

type StoreScrumSeries struct {
	Title       string      `json:"title"`
	Description string      `json:"description"`
	StartsAt    time.Time   `json:"startsAt"`
	EndsAt      time.Time   `json:"endsAt"`
	IsAllDay    bool        `json:"isAllDay"`
	Color       string      `json:"color"`
	IsFree      bool        `json:"isFree"`
	IssueIDs    []uuid.UUID `json:"issueIds"`
	TimeZone    string      `json:"timeZone"`
	Weekdays    []int       `json:"weekdays"`
	Weeks       int         `json:"weeks"`
	EndsOn      *string     `json:"endsOn"`
	// TaskID is a task that becomes the first day, and IsDone is only for it.
	TaskID *uuid.UUID `json:"taskId"`
	IsDone bool       `json:"isDone"`
}

func (f *StoreScrumSeries) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.StartsAt, rule.Required),
		rule.Field(&f.EndsAt, rule.Required),
		rule.Field(&f.Color, rule.Max(255)),
		rule.Field(&f.IssueIDs, rule.Max(50)),
		rule.Field(&f.TimeZone, rule.Required, rule.Max(255)),
		rule.Field(&f.Weekdays, rule.Required, rule.Max(7), rule.Each(rule.Between(1, 7))),
		rule.Field(&f.Weeks, rule.Between(1, 12)),
	)
}

// UpdateScrumDay changes one day only.
type UpdateScrumDay struct {
	scrumtasks.UpdateScrumTask
	// StopsRepeating makes this day a task of its own, and the last one.
	StopsRepeating bool `json:"stopsRepeating"`
}

// UpdateScrumSeries changes a day and those after it, apart from IsDone, which
// is for that day alone.
type UpdateScrumSeries struct {
	scrumtasks.UpdateScrumTask
	TimeZone validation.Sometimes[string]  `json:"timeZone"`
	Weekdays validation.Sometimes[[]int]   `json:"weekdays"`
	Weeks    validation.Sometimes[int]     `json:"weeks"`
	EndsOn   validation.Sometimes[*string] `json:"endsOn"`
}

func (f *UpdateScrumSeries) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.StartsAt, rule.Required),
		rule.Field(&f.EndsAt, rule.Required),
		rule.Field(&f.Color, rule.Required, rule.Max(255)),
		rule.Field(&f.IssueIDs, rule.Max(50)),
		rule.Field(&f.TimeZone, rule.Required, rule.Max(255)),
		rule.Field(&f.Weekdays, rule.Required, rule.Max(7), rule.Each(rule.Between(1, 7))),
		rule.Field(&f.Weeks, rule.Between(1, 12)),
	)
}

func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreScrumSeries]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	series := models.ScrumSeries{
		WorkspaceID: workspace.ID,
		UserID:      user.ID,
		Title:       form.Title,
		Description: models.SanitizeRichText(form.Description),
		Color:       cmp.Or(form.Color, "blue"),
		IsFree:      form.IsFree,
		TimeZone:    form.TimeZone,
		Weeks:       form.Weeks,
	}
	setWeekdays(&series, form.Weekdays)
	if err := setTimes(&series, form.StartsAt.UTC(), form.EndsAt.UTC(), form.IsAllDay); err != nil {
		return web.Fail(err)
	}
	if err := setEnd(&series, form.EndsOn); err != nil {
		return web.Fail(err)
	}
	if err := check(&series); err != nil {
		return web.Fail(err)
	}

	first := series.Day(series.StartsOn)
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		if err := model.Create(ctx, &series); err != nil {
			return err
		}
		if len(form.IssueIDs) > 0 {
			if err := scrumtasks.LinkIssues(ctx, &workspace, user, &series, seriesIssues(&series), form.IssueIDs); err != nil {
				return err
			}
		}
		if form.TaskID == nil {
			first = series.Day(series.StartsOn)
			return nil
		}

		first, err = model.Related[models.ScrumTask](&workspace, "scrum_tasks").
			WhereEq("user_id", user.ID).
			WhereNull("series_id").
			Find(ctx, *form.TaskID)
		if db.IsNotFound(err) {
			return web.Errorf(http.StatusBadRequest, "Invalid task")
		}
		if err != nil {
			return err
		}
		if err := standIn(ctx, &first, &series, series.StartsOn); err != nil {
			return err
		}

		return scrumtasks.Save(ctx, &workspace, user, &first, &scrumtasks.UpdateScrumTask{
			Title:       sent(form.Title),
			Description: sent(&form.Description),
			StartsAt:    sent(form.StartsAt),
			EndsAt:      sent(form.EndsAt),
			IsAllDay:    sent(form.IsAllDay),
			IsDone:      sent(form.IsDone),
			Color:       sent(series.Color),
			IsFree:      sent(form.IsFree),
			IssueIDs:    sent(form.IssueIDs),
		})
	})
	if err != nil {
		return web.Fail(err)
	}

	return scrumtasks.Respond(r, &workspace, first, web.Created)
}

// UpdateDay changes one day, which from then on is a task of its own in all but
// name.
func UpdateDay(r *web.Request) *web.Response {
	workspace, series, err := access.ScrumSeries(r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateScrumDay]()
	if err != nil {
		return web.Fail(err)
	}

	var task models.ScrumTask
	err = db.Transaction(r, func(ctx context.Context) error {
		date, err := lockDay(ctx, r, &workspace, &series, &task)
		if err != nil {
			return err
		}
		if err := saveDay(ctx, &task); err != nil {
			return err
		}
		if err := scrumtasks.Save(ctx, &workspace, r.User[models.User](), &task, &form.UpdateScrumTask); err != nil {
			return err
		}
		if !form.StopsRepeating {
			return nil
		}

		if err := release(ctx, &series, date); err != nil {
			return err
		}
		if err := end(ctx, &series, date); err != nil {
			return err
		}
		task, err = model.Query[models.ScrumTask]().Find(ctx, task.ID)

		return err
	})
	if err != nil {
		return web.Fail(err)
	}

	return scrumtasks.Respond(r, &workspace, task, web.JSON)
}

func DestroyDay(r *web.Request) *web.Response {
	workspace, series, err := access.ScrumSeries(r)
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		var task models.ScrumTask
		date, err := lockDay(ctx, r, &workspace, &series, &task)
		if err != nil {
			return err
		}
		if task.IsUnsaved() {
			return skip(ctx, &series, date)
		}

		return model.Delete(ctx, &task)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// UpdateFrom changes a day and those after it, by ending the series the day
// before and starting another. Later days that were changed on their own keep
// what they have.
func UpdateFrom(r *web.Request) *web.Response {
	workspace, series, err := access.ScrumSeries(r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateScrumSeries]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	err = db.Transaction(r, func(ctx context.Context) error {
		var task models.ScrumTask
		date, err := lockDay(ctx, r, &workspace, &series, &task)
		if err != nil {
			return err
		}
		next, err := changed(&series, &task, date, &form)
		if err != nil {
			return err
		}

		if err := replaceFrom(ctx, &series, &next, date); err != nil {
			return err
		}
		if ids, sent := form.IssueIDs.Get(); sent {
			if err := scrumtasks.LinkIssues(ctx, &workspace, user, &next, seriesIssues(&next), ids); err != nil {
				return err
			}
		}

		// Days that keep their own date can't move with the others.
		shift := next.StartsOn.Sub(date)
		if form.Weekdays.Present {
			shift = 0
		}
		if err := moveLater(ctx, &series, &next, date, shift); err != nil {
			return err
		}

		if task.IsUnsaved() {
			if !form.IsDone.Present {
				return nil
			}
			task = next.Day(next.StartsOn)
			if err := saveDay(ctx, &task); err != nil {
				return err
			}

			return scrumtasks.Save(ctx, &workspace, user, &task, &scrumtasks.UpdateScrumTask{IsDone: form.IsDone})
		}
		if err := standIn(ctx, &task, &next, next.StartsOn); err != nil {
			return err
		}

		return scrumtasks.Save(ctx, &workspace, user, &task, &form.UpdateScrumTask)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// DestroyFrom deletes a day and those after it, with those that were changed on
// their own.
func DestroyFrom(r *web.Request) *web.Response {
	workspace, series, err := access.ScrumSeries(r)
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		var task models.ScrumTask
		date, err := lockDay(ctx, r, &workspace, &series, &task)
		if err != nil {
			return err
		}
		_, err = db.Table("scrum_tasks").
			WhereEq("series_id", series.ID).
			Where("occurs_on", ">=", date).
			Delete(ctx)
		if err != nil {
			return err
		}

		return end(ctx, &series, date)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
