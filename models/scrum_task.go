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
	IsAllDay bool   `json:"isAllDay"`
	IsDone   bool   `json:"isDone"`
	Color    string `json:"color"`
	// IsFree says that the owner can still be booked during the task.
	IsFree    bool      `json:"isFree"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`

	Issues []Issue `json:"-" model:"belongs_to_many,table=issue_scrum_task"`
}

type ScrumTaskIssue struct {
	IssueReference
	TeamID uuid.UUID `json:"teamId"`
}

type ScrumTaskDetails struct {
	ScrumTask
	Issues []ScrumTaskIssue `json:"issues"`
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
// that the visibility doesn't take in.
func DescribeScrumTasks(ctx context.Context, tasks []ScrumTask, visibility Visibility) ([]ScrumTaskDetails, error) {
	details := make([]ScrumTaskDetails, len(tasks))
	if len(tasks) == 0 {
		return details, nil
	}

	ids := make([]uuid.UUID, len(tasks))
	for i, task := range tasks {
		ids[i] = task.ID
	}

	type link struct {
		ScrumTaskID uuid.UUID
		ID          uuid.UUID
		TeamID      uuid.UUID
		IssueKey    string
		Title       string
	}
	links, err := visibility.Scope(db.Table("issue_scrum_task").Join("issues", "issues.id", "=", "issue_scrum_task.issue_id")).
		WhereIn("issue_scrum_task.scrum_task_id", ids).
		Select("issue_scrum_task.scrum_task_id", "issues.id", "issues.team_id", "issues.issue_key", "issues.title").
		OrderBy("issues.id").
		Get[link](ctx)
	if err != nil {
		return nil, err
	}

	byTask := map[uuid.UUID][]ScrumTaskIssue{}
	for _, link := range links {
		byTask[link.ScrumTaskID] = append(byTask[link.ScrumTaskID], ScrumTaskIssue{
			IssueReference: IssueReference{ID: link.ID, IssueKey: link.IssueKey, Title: link.Title},
			TeamID:         link.TeamID,
		})
	}
	for i, task := range tasks {
		details[i] = ScrumTaskDetails{ScrumTask: task, Issues: append([]ScrumTaskIssue{}, byTask[task.ID]...)}
	}

	return details, nil
}

func (t ScrumTask) Describe(ctx context.Context, visibility Visibility) (ScrumTaskDetails, error) {
	details, err := DescribeScrumTasks(ctx, []ScrumTask{t}, visibility)
	if err != nil {
		return ScrumTaskDetails{}, err
	}

	return details[0], nil
}
