package realtime

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
)

var Upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		origin := r.Header.Get("Origin")
		if origin == "" {
			return true
		}
		for _, allowed := range utils.GetTrustedOrigins() {
			if allowed == origin {
				return true
			}
		}
		return false
	},
}

const (
	// writeWait is how long a single write is allowed to block.
	writeWait = 10 * time.Second
	// pongWait is how long we wait for a pong before considering the peer dead.
	pongWait = 60 * time.Second
	// pingPeriod must be less than pongWait so pings are sent before it expires.
	pingPeriod = (pongWait * 9) / 10
	// sendBuffer is the per-client outbound queue depth.
	sendBuffer = 16
)

// Event is the envelope for every message pushed to clients.
type Event struct {
	Type string `json:"type"`
	Data any    `json:"data"`
}

// client is a single WebSocket connection plus the routing metadata needed to
// target it (its user and workspace).
type client struct {
	conn        *websocket.Conn
	userID      uuid.UUID
	workspaceID uuid.UUID
	send        chan []byte
}

type Hub struct {
	mu          sync.Mutex
	clients     map[*client]bool
	byUser      map[uuid.UUID]map[*client]bool
	byWorkspace map[uuid.UUID]map[*client]bool
}

func NewHub() *Hub {
	return &Hub{
		clients:     make(map[*client]bool),
		byUser:      make(map[uuid.UUID]map[*client]bool),
		byWorkspace: make(map[uuid.UUID]map[*client]bool),
	}
}

var DefaultHub = NewHub()

func (h *Hub) register(cl *client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	h.clients[cl] = true
	addToIndex(h.byUser, cl.userID, cl)
	addToIndex(h.byWorkspace, cl.workspaceID, cl)
}

func (h *Hub) unregister(cl *client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if !h.clients[cl] {
		return
	}

	delete(h.clients, cl)
	removeFromIndex(h.byUser, cl.userID, cl)
	removeFromIndex(h.byWorkspace, cl.workspaceID, cl)
	close(cl.send)
}

func addToIndex(index map[uuid.UUID]map[*client]bool, key uuid.UUID, cl *client) {
	set := index[key]
	if set == nil {
		set = make(map[*client]bool)
		index[key] = set
	}
	set[cl] = true
}

func removeFromIndex(index map[uuid.UUID]map[*client]bool, key uuid.UUID, cl *client) {
	set := index[key]
	if set == nil {
		return
	}
	delete(set, cl)
	if len(set) == 0 {
		delete(index, key)
	}
}

func (h *Hub) PublishToUser(userID uuid.UUID, eventType string, data any) {
	message, ok := marshalEvent(eventType, data)
	if !ok {
		return
	}

	h.mu.Lock()
	defer h.mu.Unlock()

	for cl := range h.byUser[userID] {
		send(cl, message)
	}
}

func (h *Hub) PublishToUserInWorkspace(userID, workspaceID uuid.UUID, eventType string, data any) {
	message, ok := marshalEvent(eventType, data)
	if !ok {
		return
	}

	h.mu.Lock()
	defer h.mu.Unlock()

	for cl := range h.byUser[userID] {
		if cl.workspaceID == workspaceID {
			send(cl, message)
		}
	}
}

// PublishToUsersInWorkspace sends an event to the given users' connections in
// a workspace, marshalling it once for all of them.
func (h *Hub) PublishToUsersInWorkspace(userIDs []uuid.UUID, workspaceID uuid.UUID, eventType string, data any) {
	if len(userIDs) == 0 {
		return
	}

	message, ok := marshalEvent(eventType, data)
	if !ok {
		return
	}

	h.mu.Lock()
	defer h.mu.Unlock()

	for _, userID := range userIDs {
		for cl := range h.byUser[userID] {
			if cl.workspaceID == workspaceID {
				send(cl, message)
			}
		}
	}
}

// PublishToWorkspace sends an event to every connection in a workspace.
func (h *Hub) PublishToWorkspace(workspaceID uuid.UUID, eventType string, data any) {
	h.PublishToWorkspaceExcept(workspaceID, uuid.Nil, eventType, data)
}

// PublishToWorkspaceExcept sends an event to every connection in a workspace
// except those belonging to exceptUserID. Pass uuid.Nil to exclude no one.
func (h *Hub) PublishToWorkspaceExcept(workspaceID, exceptUserID uuid.UUID, eventType string, data any) {
	message, ok := marshalEvent(eventType, data)
	if !ok {
		return
	}

	h.mu.Lock()
	defer h.mu.Unlock()

	for cl := range h.byWorkspace[workspaceID] {
		if cl.userID == exceptUserID {
			continue
		}
		send(cl, message)
	}
}

func marshalEvent(eventType string, data any) ([]byte, bool) {
	message, err := json.Marshal(Event{Type: eventType, Data: data})
	if err != nil {
		slog.Error("realtime: failed to marshal event", "eventType", eventType, "err", err)
		return nil, false
	}
	return message, true
}

// send enqueues a message on the client's outbound channel without blocking; a
// slow/stalled consumer is dropped rather than stalling the publisher.
func send(cl *client, message []byte) {
	select {
	case cl.send <- message:
	default:
	}
}

func (h *Hub) HandleConnection(c *gin.Context) {
	currentUser, err := repo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	workspaceID, err := uuid.Parse(c.Param("workspaceID"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	conn, err := Upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		slog.Warn("realtime: failed to upgrade websocket connection", "err", err)
		return
	}

	cl := &client{
		conn:        conn,
		userID:      currentUser.ID,
		workspaceID: workspaceID,
		send:        make(chan []byte, sendBuffer),
	}

	h.register(cl)

	go h.writePump(cl)
	h.readPump(cl)
}

func (h *Hub) readPump(cl *client) {
	defer h.unregister(cl)

	cl.conn.SetReadDeadline(time.Now().Add(pongWait))
	cl.conn.SetPongHandler(func(string) error {
		cl.conn.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})

	for {
		if _, _, err := cl.conn.ReadMessage(); err != nil {
			return
		}
	}
}

func (h *Hub) writePump(cl *client) {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		cl.conn.Close()
	}()

	for {
		select {
		case message, ok := <-cl.send:
			cl.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				// Hub closed the channel during unregister.
				cl.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			if err := cl.conn.WriteMessage(websocket.TextMessage, message); err != nil {
				return
			}
		case <-ticker.C:
			cl.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := cl.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
