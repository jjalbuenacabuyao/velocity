package models

import (
	"context"
	"slices"
	"time"
	// A server may have no time zones of its own.
	_ "time/tzdata"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

// ScrumSeries is a task that repeats on someone's scrumsheet. Its days are
// worked out when a sheet is read. One that is changed is saved as a ScrumTask,
// and its date is then among those the series skips, like that of one that is
// deleted.
type ScrumSeries struct {
	ID          uuid.UUID
	WorkspaceID uuid.UUID
	UserID      uuid.UUID
	Title       string
	Description string
	Color       string
	IsFree      bool
	IsAllDay    bool
	// StartsOn is the first day, and always one that the series takes in.
	StartsOn time.Time
	// StartMinute is the time of day in TimeZone, so that it stays the same when
	// the clocks change.
	StartMinute int
	Minutes     int
	TimeZone    string
	// Weekdays are from 1, a Monday, to 7.
	Weekdays db.JSON[[]int]
	// Weeks is how many weeks apart it repeats.
	Weeks     int
	EndsOn    *time.Time
	CreatedAt time.Time
	UpdatedAt time.Time

	Issues []Issue `model:"belongs_to_many,table=issue_scrum_series"`
}

func (ScrumSeries) TableName() string {
	return "scrum_series"
}

// Weekday is from 1, a Monday, to 7.
func Weekday(date time.Time) int {
	return (int(date.Weekday())+6)%7 + 1
}

func (s *ScrumSeries) Location() *time.Location {
	zone, err := time.LoadLocation(s.TimeZone)
	if err != nil {
		return time.UTC
	}

	return zone
}

// TakesIn says whether the series repeats on the date, which it may still skip.
func (s *ScrumSeries) TakesIn(date time.Time) bool {
	if date.Before(s.StartsOn) || s.EndsOn != nil && date.After(*s.EndsOn) {
		return false
	}
	if !slices.Contains(s.Weekdays.V, Weekday(date)) {
		return false
	}

	monday := func(date time.Time) time.Time { return date.AddDate(0, 0, 1-Weekday(date)) }
	weeks := int(monday(date).Sub(monday(s.StartsOn)).Hours()) / (7 * 24)

	return weeks%s.Weeks == 0
}

// Day is the task that the series has on the date.
func (s *ScrumSeries) Day(date time.Time) ScrumTask {
	startsAt, endsAt := date, date.AddDate(0, 0, 1)
	if !s.IsAllDay {
		startsAt = time.Date(date.Year(), date.Month(), date.Day(), 0, s.StartMinute, 0, 0, s.Location()).UTC()
		endsAt = startsAt.Add(time.Duration(s.Minutes) * time.Minute)
	}

	return ScrumTask{
		WorkspaceID: s.WorkspaceID,
		UserID:      s.UserID,
		Title:       s.Title,
		Description: s.Description,
		StartsAt:    startsAt,
		EndsAt:      endsAt,
		IsAllDay:    s.IsAllDay,
		Color:       s.Color,
		IsFree:      s.IsFree,
		SeriesID:    &s.ID,
		OccursOn:    &date,
		CreatedAt:   s.CreatedAt,
		UpdatedAt:   s.UpdatedAt,
	}
}

func (s *ScrumSeries) describe(date time.Time) *ScrumTaskSeries {
	described := ScrumTaskSeries{ID: s.ID, OccursOn: date.Format(time.DateOnly), Weekdays: s.Weekdays.V, Weeks: s.Weeks}
	if s.EndsOn != nil {
		endsOn := s.EndsOn.Format(time.DateOnly)
		described.EndsOn = &endsOn
	}

	return &described
}

// ScrumSeriesDays works out which tasks someone's series have between two
// moments, leaving out the days that are saved on their own or were deleted.
func (w *Workspace) ScrumSeriesDays(ctx context.Context, ownerID uuid.UUID, from, to time.Time) ([]ScrumTask, error) {
	// A date begins and ends up to a day apart around the world, and a task may
	// run on into the next.
	first := from.UTC().Truncate(24*time.Hour).AddDate(0, 0, -2)
	last := to.UTC().Truncate(24*time.Hour).AddDate(0, 0, 1)

	series, err := model.Related[ScrumSeries](w, "scrum_series").
		WhereEq("user_id", ownerID).
		Where("starts_on", "<=", last).
		WhereGroup(func(q *model.Builder[ScrumSeries]) *model.Builder[ScrumSeries] {
			return q.WhereNull("ends_on").OrWhere("ends_on", ">=", first)
		}).
		OrderBy("id").
		Get(ctx)
	if err != nil || len(series) == 0 {
		return nil, err
	}

	ids := make([]uuid.UUID, len(series))
	for i, one := range series {
		ids[i] = one.ID
	}
	skipped, err := skippedDays(ctx, db.Table("scrum_series_skips").
		WhereIn("series_id", ids).
		Where("date", ">=", first).
		Where("date", "<=", last))
	if err != nil {
		return nil, err
	}

	var days []ScrumTask
	for i := range series {
		for date := first; !date.After(last); date = date.AddDate(0, 0, 1) {
			if !series[i].TakesIn(date) || skipped[seriesDay{series[i].ID, date}] {
				continue
			}
			if day := series[i].Day(date); day.StartsAt.Before(to) && day.EndsAt.After(from) {
				days = append(days, day)
			}
		}
	}

	return days, nil
}

type seriesDay struct {
	SeriesID uuid.UUID
	Date     time.Time
}

func skippedDays(ctx context.Context, skips *db.Query) (map[seriesDay]bool, error) {
	days, err := skips.Get[seriesDay](ctx)
	if err != nil {
		return nil, err
	}

	skipped := make(map[seriesDay]bool, len(days))
	for _, day := range days {
		skipped[seriesDay{day.SeriesID, day.Date.UTC()}] = true
	}

	return skipped, nil
}

// daysOver counts the days that have passed, apart from those that are skipped.
func (s *ScrumSeries) daysOver(skipped map[seriesDay]bool) int {
	// Only the dates around today need their time of day, which takes the time
	// zone to work out.
	last := time.Now().UTC().Truncate(24*time.Hour).AddDate(0, 0, 1)
	for day := s.Day(last); !day.IsOver(s.Location()); day = s.Day(last) {
		last = last.AddDate(0, 0, -1)
	}

	count := 0
	for date := s.StartsOn.UTC(); !date.After(last); date = date.AddDate(0, 0, 1) {
		if s.TakesIn(date) && !skipped[seriesDay{s.ID, date}] {
			count++
		}
	}

	return count
}
