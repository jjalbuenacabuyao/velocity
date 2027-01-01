package models

import (
	"cmp"
	"context"
	"maps"
	"math"
	"slices"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

type TimeSpent struct {
	Minutes int          `json:"minutes"`
	People  []PersonTime `json:"people"`
	// OtherMinutes are those of people whose scrumsheets the user may not see,
	// so that nobody is named to someone who couldn't look it up.
	OtherMinutes int `json:"otherMinutes"`
}

type PersonTime struct {
	Author
	Minutes int `json:"minutes"`
}

// TimeSpentOn adds up the scrum tasks that are done and linked to the issue or to
// a sub-issue, however deep. The total is the same for everyone who may see the
// issue, so like its done percentage it takes in sub-issues they can't see.
func (w *Workspace) TimeSpentOn(ctx context.Context, issue *Issue, user *User) (TimeSpent, error) {
	spent := TimeSpent{People: []PersonTime{}}

	byUser, err := issue.minutesByUser(ctx)
	if err != nil || len(byUser) == 0 {
		return spent, err
	}
	for _, minutes := range byUser {
		spent.Minutes += minutes
	}
	spent.OtherMinutes = spent.Minutes

	owners, err := w.ScrumsheetOwners(ctx, user)
	if err != nil {
		return spent, err
	}
	members, err := owners.
		WhereIn("users.id", slices.Collect(maps.Keys(byUser))).
		OrderBy("users.first_name").
		OrderBy("users.last_name").
		OrderBy("users.id").
		Get(ctx)
	if err != nil {
		return spent, err
	}
	for _, member := range members {
		minutes := byUser[member.ID]
		spent.OtherMinutes -= minutes
		spent.People = append(spent.People, PersonTime{
			Author: Author{
				ID: member.ID, FirstName: member.FirstName, LastName: member.LastName, Thumbnail: member.Thumbnail,
			},
			Minutes: minutes,
		})
	}
	slices.SortStableFunc(spent.People, func(a, b PersonTime) int {
		return cmp.Compare(b.Minutes, a.Minutes)
	})

	return spent, nil
}

// minutesByUser shares a task's time out evenly among its issues, including any
// the reader can't see, so that no hour is counted twice across them. All-day
// tasks don't say how long they took, and are left out.
func (i *Issue) minutesByUser(ctx context.Context) (map[uuid.UUID]int, error) {
	issueIDs, err := i.withSubIssues(ctx)
	if err != nil {
		return nil, err
	}

	type row struct {
		UserID  uuid.UUID
		Minutes float64
	}
	saved, err := db.Table("issue_scrum_task").
		Join("scrum_tasks", "scrum_tasks.id", "=", "issue_scrum_task.scrum_task_id").
		WhereIn("issue_scrum_task.issue_id", issueIDs).
		WhereEq("scrum_tasks.is_all_day", false).
		WhereRaw("coalesce(scrum_tasks.is_done, scrum_tasks.ends_at <= ?)", time.Now().UTC()).
		Select("scrum_tasks.user_id").
		SelectRaw(`sum(
			extract(epoch from scrum_tasks.ends_at - scrum_tasks.starts_at) / 60
			/ (select count(*) from issue_scrum_task as links where links.scrum_task_id = scrum_tasks.id)
		)::float8 as minutes`).
		GroupBy("scrum_tasks.user_id").
		Get[row](ctx)
	if err != nil {
		return nil, err
	}

	total := map[uuid.UUID]float64{}
	for _, row := range saved {
		total[row.UserID] = row.Minutes
	}
	if err := addSeriesMinutes(ctx, issueIDs, total); err != nil {
		return nil, err
	}

	// Rounded before they are added up, so that the people add up to the total.
	rounded := map[uuid.UUID]int{}
	for userID, minutes := range total {
		if whole := int(math.Round(minutes)); whole > 0 {
			rounded[userID] = whole
		}
	}

	return rounded, nil
}

// withSubIssues is the issue and every one below it.
func (i *Issue) withSubIssues(ctx context.Context) ([]uuid.UUID, error) {
	return db.Select[uuid.UUID](ctx, `with recursive tree (id) as (
		select id from issues where id = ?
		union
		select issues.id from issues join tree on issues.parent_issue_id = tree.id
	)
	select id from tree`, i.ID)
}

// addSeriesMinutes adds the days of repeating tasks that have no row of their own.
func addSeriesMinutes(ctx context.Context, issueIDs []uuid.UUID, total map[uuid.UUID]float64) error {
	linked := db.Table("issue_scrum_series").WhereIn("issue_id", issueIDs).Select("scrum_series_id")
	series, err := model.Query[ScrumSeries]().
		WhereIn("id", linked).
		WhereEq("is_all_day", false).
		Get(ctx)
	if err != nil || len(series) == 0 {
		return err
	}

	ids := make([]uuid.UUID, len(series))
	for n, one := range series {
		ids[n] = one.ID
	}
	skipped, err := skippedDays(ctx, db.Table("scrum_series_skips").WhereIn("series_id", ids))
	if err != nil {
		return err
	}

	type share struct {
		ScrumSeriesID uuid.UUID
		Share         float64
	}
	found, err := db.Table("issue_scrum_series").
		WhereIn("scrum_series_id", ids).
		Select("scrum_series_id").
		SelectRaw("(count(*) filter (where issue_id in (?)))::float8 / count(*) as share", db.In(issueIDs)).
		GroupBy("scrum_series_id").
		Get[share](ctx)
	if err != nil {
		return err
	}
	shares := map[uuid.UUID]float64{}
	for _, one := range found {
		shares[one.ScrumSeriesID] = one.Share
	}

	for _, one := range series {
		total[one.UserID] += float64(one.daysOver(skipped)*one.Minutes) * shares[one.ID]
	}

	return nil
}
