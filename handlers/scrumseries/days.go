package scrumseries

import (
	"context"
	"net/http"
	"slices"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/web"

	"app/handlers/scrumtasks"
	"app/models"
)

const day = 24 * time.Hour

func sent[T any](value T) validation.Sometimes[T] {
	return validation.Sometimes[T]{Value: value, Present: true}
}

func seriesIssues(series *models.ScrumSeries) scrumtasks.IssueLinks {
	return scrumtasks.IssueLinks{Table: "issue_scrum_series", Key: "scrum_series_id", ID: series.ID}
}

func setWeekdays(series *models.ScrumSeries, weekdays []int) {
	weekdays = slices.Clone(weekdays)
	slices.Sort(weekdays)
	series.Weekdays.V = slices.Compact(weekdays)
}

// setTimes takes the first day and the time of day from when a task is.
func setTimes(series *models.ScrumSeries, startsAt, endsAt time.Time, isAllDay bool) error {
	if err := scrumtasks.CheckTimes(startsAt, endsAt, isAllDay); err != nil {
		return err
	}

	zone := time.UTC
	if !isAllDay {
		zone = series.Location()
	}
	local := startsAt.In(zone)
	series.IsAllDay = isAllDay
	series.StartsOn = dateIn(startsAt, zone)
	series.StartMinute = local.Hour()*60 + local.Minute()
	series.Minutes = max(1, int(endsAt.Sub(startsAt)/time.Minute))

	return nil
}

func setEnd(series *models.ScrumSeries, endsOn *string) error {
	date, ok := models.ParseDate(endsOn)
	if !ok {
		return web.Errorf(http.StatusBadRequest, "Invalid end date")
	}
	series.EndsOn = date

	return nil
}

func check(series *models.ScrumSeries) error {
	// Local is the server's, and not a place.
	if _, err := time.LoadLocation(series.TimeZone); err != nil || series.TimeZone == "Local" {
		return web.Errorf(http.StatusBadRequest, "Invalid time zone")
	}
	if !slices.Contains(series.Weekdays.V, models.Weekday(series.StartsOn)) {
		return web.Errorf(http.StatusBadRequest, "The first day must be one that the task repeats on")
	}
	if series.EndsOn != nil && series.EndsOn.Before(series.StartsOn) {
		return web.Errorf(http.StatusBadRequest, "A task can't stop repeating before its first day")
	}

	return nil
}

func dateIn(at time.Time, zone *time.Location) time.Time {
	local := at.In(zone)

	return time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, time.UTC)
}

// changed is the series as it will be from the date on, when it has the task.
func changed(series *models.ScrumSeries, task *models.ScrumTask, date time.Time, form *UpdateScrumSeries) (models.ScrumSeries, error) {
	next := *series
	next.StartsOn = date
	if title, sent := form.Title.Get(); sent {
		next.Title = title
	}
	if description, sent := form.Description.Get(); sent {
		next.Description = ""
		if description != nil {
			next.Description = models.SanitizeRichText(*description)
		}
	}
	if color, sent := form.Color.Get(); sent {
		next.Color = color
	}
	if isFree, sent := form.IsFree.Get(); sent {
		next.IsFree = isFree
	}
	if weeks, sent := form.Weeks.Get(); sent {
		next.Weeks = weeks
	}
	if endsOn, sent := form.EndsOn.Get(); sent {
		if err := setEnd(&next, endsOn); err != nil {
			return next, err
		}
	}
	if zone, sent := form.TimeZone.Get(); sent {
		next.TimeZone = zone
	}

	if form.StartsAt.Present || form.EndsAt.Present || form.IsAllDay.Present || form.TimeZone.Present {
		startsAt, endsAt, isAllDay := task.StartsAt, task.EndsAt, task.IsAllDay
		if at, sent := form.StartsAt.Get(); sent {
			startsAt = at
		}
		if at, sent := form.EndsAt.Get(); sent {
			endsAt = at
		}
		if allDay, sent := form.IsAllDay.Get(); sent {
			isAllDay = allDay
		}
		if err := setTimes(&next, startsAt.UTC(), endsAt.UTC(), isAllDay); err != nil {
			return next, err
		}

		zoneOf := func(task *models.ScrumTask) *time.Location {
			if task.IsAllDay {
				return time.UTC
			}

			return next.Location()
		}
		// In another time zone, the same moment can be on another date.
		usual := series.Day(date)
		zoned := dateIn(usual.StartsAt, zoneOf(&usual))
		moved := !next.StartsOn.Equal(dateIn(task.StartsAt, zoneOf(task)))
		if !moved && !form.Weekdays.Present {
			next.StartsOn = zoned
		}

		switch {
		case form.Weekdays.Present:
		case len(next.Weekdays.V) == 1:
			setWeekdays(&next, []int{models.Weekday(next.StartsOn)})
		case moved:
			return next, web.Errorf(http.StatusBadRequest, "A task that repeats on several weekdays can only be moved one day at a time")
		default:
			shift := int(zoned.Sub(date) / day)
			weekdays := make([]int, len(series.Weekdays.V))
			for i, weekday := range series.Weekdays.V {
				weekdays[i] = (weekday-1+shift+7)%7 + 1
			}
			setWeekdays(&next, weekdays)
		}
	}
	if weekdays, sent := form.Weekdays.Get(); sent {
		setWeekdays(&next, weekdays)
	}

	return next, check(&next)
}

// lockDay finds the day of the series in the route, saved or not, with the
// workspace locked, so that two requests can't both save the same one.
func lockDay(ctx context.Context, r *web.Request, workspace *models.Workspace, series *models.ScrumSeries, task *models.ScrumTask) (time.Time, error) {
	date, err := time.Parse(time.DateOnly, r.PathValue("date"))
	if err != nil {
		return date, web.Errorf(http.StatusNotFound, "Not found")
	}
	if err := workspace.Lock(ctx); err != nil {
		return date, err
	}
	*series, err = model.Query[models.ScrumSeries]().Find(ctx, series.ID)
	if db.IsNotFound(err) {
		return date, web.Errorf(http.StatusNotFound, "Not found")
	}
	if err != nil {
		return date, err
	}

	*task, err = model.Query[models.ScrumTask]().
		WhereEq("series_id", series.ID).
		WhereEq("occurs_on", date).
		First(ctx)
	if !db.IsNotFound(err) {
		return date, err
	}

	skipped, err := skips(series, date).WhereEq("date", date).Exists(ctx)
	if err != nil {
		return date, err
	}
	if skipped || !series.TakesIn(date) {
		return date, web.Errorf(http.StatusNotFound, "Not found")
	}
	*task = series.Day(date)

	return date, nil
}

func skips(series *models.ScrumSeries, from time.Time) *db.Query {
	return db.Table("scrum_series_skips").WhereEq("series_id", series.ID).Where("date", ">=", from)
}

func skip(ctx context.Context, series *models.ScrumSeries, dates ...time.Time) error {
	for _, date := range dates {
		_, err := db.Table("scrum_series_skips").InsertOrIgnore(ctx, db.Values{"series_id": series.ID, "date": date})
		if err != nil {
			return err
		}
	}

	return nil
}

// saveDay makes a task of a day that was worked out from its series.
func saveDay(ctx context.Context, task *models.ScrumTask) error {
	if !task.IsUnsaved() {
		return nil
	}

	task.CreatedAt, task.UpdatedAt = time.Time{}, time.Time{}
	if err := model.Create(ctx, task); err != nil {
		return err
	}
	if err := copyIssues(ctx, "issue_scrum_task", "scrum_task_id", task.ID, *task.SeriesID); err != nil {
		return err
	}

	return skip(ctx, &models.ScrumSeries{ID: *task.SeriesID}, *task.OccursOn)
}

// standIn makes a saved task the one that the series has on the date.
func standIn(ctx context.Context, task *models.ScrumTask, series *models.ScrumSeries, date time.Time) error {
	if err := model.Update(ctx, task, db.Values{"series_id": series.ID, "occurs_on": date}); err != nil {
		return err
	}

	return skip(ctx, series, date)
}

func copyIssues(ctx context.Context, table, key string, id, seriesID any) error {
	_, err := db.Exec(ctx, "insert into "+table+" ("+key+", issue_id) select ?, issue_id from issue_scrum_series where scrum_series_id = ?", id, seriesID)

	return err
}

// replaceFrom ends the series before the date and saves the one that comes after
// it, or changes it in place when the date is its first.
func replaceFrom(ctx context.Context, series, next *models.ScrumSeries, date time.Time) error {
	if date.Equal(series.StartsOn) {
		return model.Update(ctx, series, db.Values{
			"title": next.Title, "description": next.Description, "color": next.Color, "is_free": next.IsFree,
			"is_all_day": next.IsAllDay, "starts_on": next.StartsOn, "start_minute": next.StartMinute,
			"minutes": next.Minutes, "time_zone": next.TimeZone, "weekdays": next.Weekdays, "weeks": next.Weeks,
			"ends_on": next.EndsOn,
		})
	}

	if err := endBefore(ctx, series, date); err != nil {
		return err
	}
	next.ID = uuid.UUID{}
	next.CreatedAt, next.UpdatedAt = time.Time{}, time.Time{}
	if err := model.Create(ctx, next); err != nil {
		return err
	}

	return copyIssues(ctx, "issue_scrum_series", "scrum_series_id", next.ID, series.ID)
}

// moveLater hands what the series knows about the days from the date on to the
// one that comes after it: those that were deleted, and those saved on their own.
func moveLater(ctx context.Context, series, next *models.ScrumSeries, date time.Time, shift time.Duration) error {
	dates, err := skips(series, date).Pluck[time.Time](ctx, "date")
	if err != nil {
		return err
	}
	if _, err := skips(series, date).Delete(ctx); err != nil {
		return err
	}
	for _, skipped := range dates {
		if err := skip(ctx, next, skipped.UTC().Add(shift)); err != nil {
			return err
		}
	}

	tasks, err := model.Query[models.ScrumTask]().
		WhereEq("series_id", series.ID).
		Where("occurs_on", ">", date).
		Get(ctx)
	if err != nil {
		return err
	}
	for _, task := range tasks {
		occursOn := task.OccursOn.UTC().Add(shift)
		if next.EndsOn != nil && occursOn.After(*next.EndsOn) {
			if err := letGo(ctx, &task, series); err != nil {
				return err
			}
			continue
		}
		if err := model.Update(ctx, &task, db.Values{"series_id": next.ID, "occurs_on": occursOn}); err != nil {
			return err
		}
	}

	return nil
}

// release makes tasks of their own of the days that were saved from the date on.
func release(ctx context.Context, series *models.ScrumSeries, date time.Time) error {
	tasks, err := model.Query[models.ScrumTask]().
		WhereEq("series_id", series.ID).
		Where("occurs_on", ">=", date).
		Get(ctx)
	if err != nil {
		return err
	}
	for _, task := range tasks {
		if err := letGo(ctx, &task, series); err != nil {
			return err
		}
	}

	return nil
}

func letGo(ctx context.Context, task *models.ScrumTask, series *models.ScrumSeries) error {
	isDone := task.IsDone
	if isDone == nil {
		isOver := task.IsOver(series.Location())
		isDone = &isOver
	}

	return model.Update(ctx, task, db.Values{"series_id": nil, "occurs_on": nil, "is_done": isDone})
}

// end stops the series before the date, or deletes it when that leaves nothing.
func end(ctx context.Context, series *models.ScrumSeries, date time.Time) error {
	if date.Equal(series.StartsOn) {
		return model.Delete(ctx, series)
	}
	if _, err := skips(series, date).Delete(ctx); err != nil {
		return err
	}

	return endBefore(ctx, series, date)
}

func endBefore(ctx context.Context, series *models.ScrumSeries, date time.Time) error {
	last := date.AddDate(0, 0, -1)
	if series.EndsOn != nil && series.EndsOn.Before(last) {
		return nil
	}

	return model.Update(ctx, series, db.Values{"ends_on": last})
}
