// Package realtime fans out notification events to connected SSE clients.
// It is in-memory and scoped to a single backend process; there is no
// requirement here for multi-instance fan-out.
package realtime

import (
	"sync"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
)

type Hub struct {
	mu    sync.Mutex
	conns map[uuid.UUID][]chan models.Notification
}

func NewHub() *Hub {
	return &Hub{
		conns: make(map[uuid.UUID][]chan models.Notification),
	}
}

// DefaultHub is the process-wide hub used by the notification helper and the
// SSE stream handler.
var DefaultHub = NewHub()

func (h *Hub) Register(userID uuid.UUID) chan models.Notification {
	ch := make(chan models.Notification, 8)

	h.mu.Lock()
	h.conns[userID] = append(h.conns[userID], ch)
	h.mu.Unlock()

	return ch
}

func (h *Hub) Unregister(userID uuid.UUID, ch chan models.Notification) {
	h.mu.Lock()
	defer h.mu.Unlock()

	conns := h.conns[userID]
	for i, c := range conns {
		if c == ch {
			h.conns[userID] = append(conns[:i], conns[i+1:]...)
			break
		}
	}
	if len(h.conns[userID]) == 0 {
		delete(h.conns, userID)
	}
	close(ch)
}

func (h *Hub) Publish(userID uuid.UUID, n models.Notification) {
	h.mu.Lock()
	defer h.mu.Unlock()

	for _, ch := range h.conns[userID] {
		select {
		case ch <- n:
		default:
			// Slow/stalled consumer; drop rather than block publishing.
		}
	}
}
