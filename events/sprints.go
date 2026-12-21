package events

import "uuid"

type SprintChanged struct {
	WorkspaceID uuid.UUID
	SprintID    uuid.UUID
	// WasPrivate says the sprint was only its creator's before this, being a
	// draft, or that it didn't exist.
	WasPrivate bool
}

type SprintDeleted struct {
	WorkspaceID uuid.UUID
	SprintID    uuid.UUID
	TeamID      uuid.UUID
	CreatedByID *uuid.UUID
	WasPrivate  bool
}

// SprintFeedChanged is a change to a sprint's history, comments or files.
type SprintFeedChanged struct {
	WorkspaceID uuid.UUID
	SprintID    uuid.UUID
}
