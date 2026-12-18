package events

import "uuid"

type NotificationsCreated struct {
	WorkspaceID uuid.UUID
	IDs         []uuid.UUID
}
