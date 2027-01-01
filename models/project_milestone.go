package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"

	"app/events"
)

// ProjectMilestone is a stage of a project, which some of its issues lead up to.
type ProjectMilestone struct {
	ID        uuid.UUID  `json:"id"`
	ProjectID uuid.UUID  `json:"projectId"`
	Name      string     `json:"name"`
	DueDate   *time.Time `json:"dueDate"`
	CreatedAt time.Time  `json:"createdAt"`
	UpdatedAt time.Time  `json:"updatedAt"`
}

// MilestonesOf lists the projects' milestones in the order they are due. Those
// without a date come last.
func MilestonesOf(ctx context.Context, projectIDs []uuid.UUID) ([]ProjectMilestone, error) {
	return model.Query[ProjectMilestone]().
		WhereIn("project_id", projectIDs).
		OrderByRaw("due_date asc nulls last").
		OrderBy("created_at").
		OrderBy("id").
		Get(ctx)
}

// TakeFromIssues takes the milestone off its issues, before it is deleted. Call
// it inside the transaction, with the workspace locked.
func (m *ProjectMilestone) TakeFromIssues(ctx context.Context, actor *User) error {
	issues, err := model.Query[Issue]().WhereEq("milestone_id", m.ID).Get(ctx)
	if err != nil {
		return err
	}

	change := Change{Field: ActivityMilestone, Message: "removed from milestone"}
	for _, issue := range issues {
		if err := model.Update(ctx, &issue, db.Values{"milestone_id": nil}); err != nil {
			return err
		}
		if err := issue.Record(ctx, actor.ID, change); err != nil {
			return err
		}
		if err := issue.NotifyFollowers(ctx, actor, NotificationActivity, change); err != nil {
			return err
		}
		if err := event.Dispatch(ctx, events.IssueChanged{WorkspaceID: issue.WorkspaceID, IssueID: issue.ID}); err != nil {
			return err
		}
	}

	return nil
}
