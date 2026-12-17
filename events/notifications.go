package events

import "uuid"

// NotificationsCreated are notifications that have just been saved.
type NotificationsCreated struct {
	WorkspaceID uuid.UUID
	IDs         []uuid.UUID
}
