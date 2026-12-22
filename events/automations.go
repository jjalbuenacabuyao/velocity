package events

import "uuid"

// IssueTriggered is something done to an issue that its team's automations may
// act on. Fields are the names of what an update changed.
type IssueTriggered struct {
	WorkspaceID uuid.UUID
	IssueID     uuid.UUID
	ActorID     uuid.UUID
	Trigger     string
	Fields      []string
	CommentID   *uuid.UUID
}

// SprintTriggered is a sprint entering a stage, which its team's automations
// may act on.
type SprintTriggered struct {
	WorkspaceID uuid.UUID
	SprintID    uuid.UUID
	ActorID     uuid.UUID
	Trigger     string
}
