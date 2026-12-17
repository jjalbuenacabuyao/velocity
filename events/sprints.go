package events

import "uuid"

// SprintChanged is a sprint that was made or changed.
type SprintChanged struct {
	WorkspaceID uuid.UUID
	SprintID    uuid.UUID
	// WasPrivate says the sprint was only its creator's before this, being a
	// draft, or that it didn't exist.
	WasPrivate bool
}

// SprintDeleted is a sprint that is gone.
type SprintDeleted struct {
	WorkspaceID uuid.UUID
	SprintID    uuid.UUID
	TeamID      uuid.UUID
	CreatedByID *uuid.UUID
	// WasPrivate says the sprint was only its creator's, being a draft.
	WasPrivate bool
}
