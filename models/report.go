package models

import (
	"cmp"
	"context"
	"math"
	"slices"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

// Tally counts issues, and adds up their story points. An issue without an
// estimate adds no points.
type Tally struct {
	Issues int `json:"issues"`
	Points int `json:"points"`
}

func (t *Tally) add(points *int) {
	t.Issues++
	if points != nil {
		t.Points += *points
	}
}

// SprintStanding is what a sprint held at some moment, and how much of it was
// done. Cancelled and duplicate issues aren't work, so they are in neither.
type SprintStanding struct {
	Scope Tally `json:"scope"`
	Done  Tally `json:"done"`
}

type SprintDay struct {
	Date string `json:"date"`
	SprintStanding
}

type SprintReport struct {
	StartedAt  time.Time  `json:"startedAt"`
	FinishedAt *time.Time `json:"finishedAt"`
	// Start is the sprint as it began, and Days as each day ended. The last day
	// is as far as it has got.
	Start SprintStanding `json:"start"`
	Days  []SprintDay    `json:"days"`
	// Unestimated are the issues in the sprint without story points.
	Unestimated int `json:"unestimated"`
}

// Report follows the sprint from when it was started to when it was finished, or
// until now, in days of the time zone. It is nil for one that hasn't started.
func (s *Sprint) Report(ctx context.Context, zone *time.Location) (*SprintReport, error) {
	if s.StartedAt == nil {
		return nil, nil
	}
	histories, err := sprintHistories(ctx, s.ID)
	if err != nil {
		return nil, err
	}

	end := time.Now()
	if s.FinishedAt != nil {
		end = *s.FinishedAt
	}
	report := &SprintReport{StartedAt: *s.StartedAt, FinishedAt: s.FinishedAt}
	report.Start, _ = standingAt(histories, s.ID, *s.StartedAt)
	for day := startOfDay(s.StartedAt.In(zone)); len(report.Days) == 0 || day.Before(end); day = day.AddDate(0, 0, 1) {
		until := day.AddDate(0, 0, 1)
		if until.After(end) {
			until = end
		}
		standing, unestimated := standingAt(histories, s.ID, until)
		report.Days = append(report.Days, SprintDay{Date: day.Format(time.DateOnly), SprintStanding: standing})
		report.Unestimated = unestimated
	}

	return report, nil
}

// sprintHistories has the states of each top-level issue that was ever in one of
// the sprints, oldest first.
func sprintHistories(ctx context.Context, sprintIDs ...uuid.UUID) ([][]IssueState, error) {
	if len(sprintIDs) == 0 {
		return nil, nil
	}

	states, err := db.Table("issue_states").
		Join("issues", "issues.id", "=", "issue_states.issue_id").
		WhereNull("issues.parent_issue_id").
		WhereIn("issue_states.issue_id", db.Table("issue_states").WhereIn("sprint_id", sprintIDs).Select("issue_id")).
		OrderBy("issue_states.issue_id").
		OrderBy("issue_states.created_at").
		Select("issue_states.*").
		Get[IssueState](ctx)
	if err != nil {
		return nil, err
	}

	var histories [][]IssueState
	for i, state := range states {
		if i == 0 || state.IssueID != states[i-1].IssueID {
			histories = append(histories, nil)
		}
		last := &histories[len(histories)-1]
		*last = append(*last, state)
	}

	return histories, nil
}

// standingAt also returns how many of the issues had no estimate.
func standingAt(histories [][]IssueState, sprintID uuid.UUID, at time.Time) (SprintStanding, int) {
	var standing SprintStanding
	unestimated := 0
	for _, states := range histories {
		state, known := stateAt(states, at)
		if !known || state.SprintID == nil || *state.SprintID != sprintID {
			continue
		}
		if state.StatusType == StatusCancelled || state.StatusType == StatusDuplicate {
			continue
		}

		standing.Scope.add(state.StoryPoints)
		if state.StatusType == StatusDone {
			standing.Done.add(state.StoryPoints)
		}
		if state.StoryPoints == nil {
			unestimated++
		}
	}

	return standing, unestimated
}

type TeamReport struct {
	Sprints []SprintVelocity `json:"sprints"`
	Weeks   []ReportWeek     `json:"weeks"`
	// CycleTime is nil when no issue went from in progress to done.
	CycleTime *CycleTime `json:"cycleTime"`
}

type SprintVelocity struct {
	ID         uuid.UUID `json:"id"`
	Title      string    `json:"title"`
	FinishedAt time.Time `json:"finishedAt"`
	Committed  Tally     `json:"committed"`
	Completed  Tally     `json:"completed"`
}

type ReportWeek struct {
	StartsOn  string `json:"startsOn"`
	Completed Tally  `json:"completed"`
	// MedianHours is null for a week in which no cycle ended.
	MedianHours *float64 `json:"medianHours"`
}

// CycleTime is how long issues took from first being in progress to being done.
type CycleTime struct {
	MedianHours float64 `json:"medianHours"`
	// MostHours is what 85% of the issues took at most.
	MostHours float64      `json:"mostHours"`
	Issues    int          `json:"issues"`
	Slowest   []IssueCycle `json:"slowest"`
}

type IssueCycle struct {
	IssueReference
	Hours float64 `json:"hours"`
}

const slowestShown = 5

// Report covers the team's last so many weeks, the one that isn't over yet
// included. Weeks begin on Monday in the time zone.
func (t *Team) Report(ctx context.Context, weeks int, zone *time.Location) (TeamReport, error) {
	today := startOfDay(time.Now().In(zone))
	monday := today.AddDate(0, 0, -(int(today.Weekday())+6)%7)
	since := monday.AddDate(0, 0, -7*(weeks-1))

	report := TeamReport{Weeks: make([]ReportWeek, weeks)}
	var err error
	if report.Sprints, err = t.velocitySince(ctx, since); err != nil {
		return report, err
	}
	completed, err := t.completedSince(ctx, since)
	if err != nil {
		return report, err
	}

	var cycles []IssueCycle
	next := 0
	for i := range report.Weeks {
		report.Weeks[i].StartsOn = since.AddDate(0, 0, 7*i).Format(time.DateOnly)
		end := since.AddDate(0, 0, 7*(i+1))

		var hours []float64
		for ; next < len(completed) && completed[next].CompletedAt.Before(end); next++ {
			issue := completed[next]
			report.Weeks[i].Completed.add(issue.StoryPoints)
			if issue.StartedAt == nil {
				continue
			}
			took := issue.CompletedAt.Sub(*issue.StartedAt).Hours()
			hours = append(hours, took)
			cycles = append(cycles, IssueCycle{IssueReference: issue.IssueReference, Hours: took})
		}
		if len(hours) > 0 {
			slices.Sort(hours)
			middle := median(hours)
			report.Weeks[i].MedianHours = &middle
		}
	}
	if len(cycles) == 0 {
		return report, nil
	}

	slices.SortStableFunc(cycles, func(a, b IssueCycle) int { return cmp.Compare(b.Hours, a.Hours) })
	hours := make([]float64, len(cycles))
	for i, cycle := range cycles {
		hours[len(cycles)-1-i] = cycle.Hours
	}
	report.CycleTime = &CycleTime{
		MedianHours: median(hours),
		MostHours:   hours[int(math.Ceil(float64(len(hours))*0.85))-1],
		Issues:      len(cycles),
		Slowest:     cycles[:min(len(cycles), slowestShown)],
	}

	return report, nil
}

func (t *Team) velocitySince(ctx context.Context, since time.Time) ([]SprintVelocity, error) {
	sprints, err := model.Related[Sprint](t, "sprints").
		Where("finished_at", ">=", since).
		OrderBy("finished_at").
		OrderBy("id").
		Get(ctx)
	if err != nil {
		return nil, err
	}

	ids := make([]uuid.UUID, len(sprints))
	for i, sprint := range sprints {
		ids[i] = sprint.ID
	}
	histories, err := sprintHistories(ctx, ids...)
	if err != nil {
		return nil, err
	}

	velocity := make([]SprintVelocity, len(sprints))
	for i, sprint := range sprints {
		start, _ := standingAt(histories, sprint.ID, *sprint.StartedAt)
		end, _ := standingAt(histories, sprint.ID, *sprint.FinishedAt)
		velocity[i] = SprintVelocity{
			ID: sprint.ID, Title: sprint.Title, FinishedAt: *sprint.FinishedAt,
			Committed: start.Scope, Completed: end.Done,
		}
	}

	return velocity, nil
}

type completedIssue struct {
	IssueReference
	StoryPoints *int
	StartedAt   *time.Time
	CompletedAt time.Time
}

// completedSince finds the team's top-level issues that are done, by when they
// last became so. One that was reopened took until it was done again.
func (t *Team) completedSince(ctx context.Context, since time.Time) ([]completedIssue, error) {
	return db.Select[completedIssue](ctx, `select issues.id, issues.issue_key, issues.title, issues.story_points,
			begun.at as started_at, done.at as completed_at
		from issues
		join lateral (
			select min(created_at) as at from issue_states
			where issue_id = issues.id and created_at > coalesce((
				select max(created_at) from issue_states
				where issue_id = issues.id and status_type <> ?
			), '-infinity')
		) done on done.at >= ?
		left join lateral (
			select min(created_at) as at from issue_states
			where issue_id = issues.id and status_type = ?
		) begun on true
		where issues.team_id = ? and issues.parent_issue_id is null
		order by done.at, issues.id`, StatusDone, since.UTC(), StatusInProgress, t.ID)
}

func startOfDay(at time.Time) time.Time {
	return time.Date(at.Year(), at.Month(), at.Day(), 0, 0, 0, 0, at.Location())
}

// median takes sorted values, and at least one.
func median(sorted []float64) float64 {
	middle := len(sorted) / 2
	if len(sorted)%2 == 1 {
		return sorted[middle]
	}

	return (sorted[middle-1] + sorted[middle]) / 2
}
