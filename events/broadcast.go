package events

import (
	"fmt"
	"uuid"

	"go.laravel.com/broadcast"
)

// Broadcast is a message for the browsers that have a workspace open. Each user
// has a private channel of their own, so it reaches only the users it names:
// every subscriber of a channel gets the same payload.
type Broadcast struct {
	WorkspaceID uuid.UUID
	Users       []uuid.UUID
	Type        string
	Data        any
}

func (b Broadcast) BroadcastOn() []broadcast.Channel {
	channels := make([]broadcast.Channel, 0, len(b.Users))
	for _, user := range b.Users {
		channels = append(channels, broadcast.Private(fmt.Sprintf("workspaces.%s.users.%s", b.WorkspaceID, user)))
	}

	return channels
}

func (b Broadcast) BroadcastAs() string {
	return b.Type
}

func (b Broadcast) BroadcastWith() any {
	return b.Data
}
