package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

// ScrumTaskLimit is what every task with times is shorter than, so that its day
// and two times of day are enough to say when it is. Longer work is a task on
// each day.
const ScrumTaskLimit = 24 * time.Hour

// ScrumTask is a stretch of time on someone's scrumsheet, planned or done.
type ScrumTask struct {
	ID          uuid.UUID `json:"id"`
	WorkspaceID uuid.UUID `json:"workspaceId"`
	UserID      uuid.UUID `json:"userId"`
	Title       string    `json:"title"`
	Description string    `json:"description"`
	StartsAt    time.Time `json:"startsAt"`
	EndsAt      time.Time `json:"endsAt"`
	// IsAllDay says that the task is on a date rather than between two moments.
	// StartsAt and EndsAt are then that date's midnights in UTC, whatever time
	// zone anyone is in.
	IsAllDay bool `json:"isAllDay"`
	// IsDone is null for a day of a series that counts as done once it is over.
	IsDone *bool  `json:"-"`
	Color  string `json:"color"`
	// IsFree says that the owner can still be booked during the task.
	IsFree bool `json:"isFree"`
	// SeriesID and OccursOn say which day of which series this is, whatever day
	// it has been moved to since.
	SeriesID  *uuid.UUID `json:"-"`
	OccursOn  *time.Time `json:"-"`
	CreatedAt time.Time  `json:"createdAt"`
	UpdatedAt time.Time  `json:"updatedAt"`

	Issues []Issue `json:"-" model:"belongs_to_many,table=issue_scrum_task"`
}

type ScrumTaskIssue struct {
	IssueReference
	TeamID uuid.UUID `json:"teamId"`
}

// ScrumTaskSeries says how a task repeats, and which of its days this one is.
type ScrumTaskSeries struct {
	ID       uuid.UUID `json:"id"`
	OccursOn string    `json:"occursOn"`
	Weekdays []int     `json:"weekdays"`
	Weeks    int       `json:"weeks"`
	EndsOn   *string   `json:"endsOn"`
}

type ScrumTaskDetails struct {
	ScrumTask
	// ID is the series and the date for a day that isn't saved on its own.
	ID     string           `json:"id"`
	IsDone bool             `json:"isDone"`
	Series *ScrumTaskSeries `json:"series"`
	Issues []ScrumTaskIssue `json:"issues"`
}

// IsOver says whether the task has ended. The time zone is for an all-day task,
// whose date ends at another moment in each.
func (t *ScrumTask) IsOver(zone *time.Location) bool {
	end := t.EndsAt
	if t.IsAllDay {
		end = time.Date(end.UTC().Year(), end.UTC().Month(), end.UTC().Day(), 0, 0, 0, 0, zone)
	}

	return !end.After(time.Now())
}

// ScrumsheetOwners finds the members whose scrumsheets the user may see: their
// own, and those of everyone in the teams they lead or are a member of. Admins
// see every member's, and reporters no one else's.
func (w *Workspace) ScrumsheetOwners(ctx context.Context, user *User) (*model.Builder[WorkspaceUser], error) {
	visibility, err := w.VisibilityOf(ctx, user)
	if err != nil {
		return nil, err
	}

	members := model.Related[WorkspaceUser](w, "members")
	if visibility.All {
		return members, nil
	}

	return members.WhereGroup(func(q *model.Builder[WorkspaceUser]) *model.Builder[WorkspaceUser] {
		return q.WhereEq("users.id", user.ID).OrWhereGroup(func(q *model.Builder[WorkspaceUser]) *model.Builder[WorkspaceUser] {
			return q.WhereIn("users.id", db.Table("team_user").WhereIn("team_id", visibility.Teams).Select("user_id"))
		})
	}), nil
}

// DescribeScrumTasks gives each task the issues linked to it, leaving out those
// that the visibility doesn't take in, and says how it repeats. A day that isn't
// saved on its own has the issues of its series.
func DescribeScrumTasks(ctx context.Context, tasks []ScrumTask, visibility Visibility) ([]ScrumTaskDetails, error) {
	details := make([]ScrumTaskDetails, len(tasks))
	if len(tasks) == 0 {
		return details, nil
	}

	var taskIDs, seriesIDs []uuid.UUID
	for _, task := range tasks {
		if !task.IsUnsaved() {
			taskIDs = append(taskIDs, task.ID)
		}
		if task.SeriesID != nil {
			seriesIDs = append(seriesIDs, *task.SeriesID)
		}
	}

	issues, err := scrumTaskIssues(ctx, "issue_scrum_task", "scrum_task_id", taskIDs, visibility)
	if err != nil {
		return nil, err
	}
	seriesIssues, err := scrumTaskIssues(ctx, "issue_scrum_series", "scrum_series_id", seriesIDs, visibility)
	if err != nil {
		return nil, err
	}
	series := map[uuid.UUID]ScrumSeries{}
	if len(seriesIDs) > 0 {
		found, err := model.Query[ScrumSeries]().WhereIn("id", seriesIDs).Get(ctx)
		if err != nil {
			return nil, err
		}
		for _, one := range found {
			series[one.ID] = one
		}
	}

	for i, task := range tasks {
		described := ScrumTaskDetails{ScrumTask: task, ID: task.ID.String()}
		linked, zone := issues[task.ID], time.UTC
		if task.SeriesID != nil {
			if one, ok := series[*task.SeriesID]; ok {
				described.Series = one.describe(*task.OccursOn)
				zone = one.Location()
			}
			if task.IsUnsaved() {
				described.ID = task.SeriesID.String() + ":" + task.OccursOn.Format(time.DateOnly)
				linked = seriesIssues[*task.SeriesID]
			}
		}
		if task.IsDone != nil {
			described.IsDone = *task.IsDone
		} else {
			described.IsDone = task.IsOver(zone)
		}
		described.Issues = append([]ScrumTaskIssue{}, linked...)
		details[i] = described
	}

	return details, nil
}

// scrumTaskIssues finds the issues linked to each of the tasks, or of the series.
func scrumTaskIssues(ctx context.Context, table, key string, ids []uuid.UUID, visibility Visibility) (map[uuid.UUID][]ScrumTaskIssue, error) {
	byOwner := map[uuid.UUID][]ScrumTaskIssue{}
	if len(ids) == 0 {
		return byOwner, nil
	}

	type link struct {
		OwnerID  uuid.UUID
		ID       uuid.UUID
		TeamID   uuid.UUID
		IssueKey string
		Title    string
	}
	links, err := visibility.Scope(db.Table(table).Join("issues", "issues.id", "=", table+".issue_id")).
		WhereIn(table+"."+key, ids).
		Select(table+"."+key+" as owner_id", "issues.id", "issues.team_id", "issues.issue_key", "issues.title").
		OrderBy("issues.id").
		Get[link](ctx)
	if err != nil {
		return nil, err
	}

	for _, link := range links {
		byOwner[link.OwnerID] = append(byOwner[link.OwnerID], ScrumTaskIssue{
			IssueReference: IssueReference{ID: link.ID, IssueKey: link.IssueKey, Title: link.Title},
			TeamID:         link.TeamID,
		})
	}

	return byOwner, nil
}

// IsUnsaved is true of a day that was worked out from its series.
func (t *ScrumTask) IsUnsaved() bool {
	return t.ID == uuid.UUID{}
}

func (t ScrumTask) Describe(ctx context.Context, visibility Visibility) (ScrumTaskDetails, error) {
	details, err := DescribeScrumTasks(ctx, []ScrumTask{t}, visibility)
	if err != nil {
		return ScrumTaskDetails{}, err
	}

	return details[0], nil
}
