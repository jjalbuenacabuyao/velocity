package listeners

import (
	"context"
	"uuid"

	"app/automation"
	"app/events"
	"app/models"
)

// RunAutomations runs on the queue, as an automation's steps take a while and
// the change that set it off is saved by then.
type RunAutomations struct {
	IssueID   uuid.UUID
	ActorID   uuid.UUID
	Trigger   string
	Fields    []string
	CommentID *uuid.UUID
}

func QueueAutomations(e events.IssueTriggered) RunAutomations {
	return RunAutomations{
		IssueID:   e.IssueID,
		ActorID:   e.ActorID,
		Trigger:   e.Trigger,
		Fields:    e.Fields,
		CommentID: e.CommentID,
	}
}

func (j RunAutomations) Handle(ctx context.Context) error {
	return automation.RunTriggered(ctx, automation.Triggered{
		IssueID:   j.IssueID,
		ActorID:   j.ActorID,
		Trigger:   models.TriggerType(j.Trigger),
		Fields:    j.Fields,
		CommentID: j.CommentID,
	})
}

// RunSprintAutomations runs on the queue for the same reason.
type RunSprintAutomations struct {
	SprintID uuid.UUID
	ActorID  uuid.UUID
	Trigger  string
}

func QueueSprintAutomations(e events.SprintTriggered) RunSprintAutomations {
	return RunSprintAutomations{SprintID: e.SprintID, ActorID: e.ActorID, Trigger: e.Trigger}
}

func (j RunSprintAutomations) Handle(ctx context.Context) error {
	return automation.RunSprintTriggered(ctx, automation.SprintTriggered{
		SprintID: j.SprintID,
		ActorID:  j.ActorID,
		Trigger:  models.TriggerType(j.Trigger),
	})
}
