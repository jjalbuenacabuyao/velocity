// Package realtime pushes changes to the browsers that have a workspace open,
// over one WebSocket each. A browser only listens: the server ignores whatever
// it sends, and decides by itself who gets what.
//
// The hub keeps its connections in this process's memory, so a change reaches
// the browsers connected to this server and no others. Running several servers
// behind one address would need them to share the changes (over Redis, say).
package realtime

import (
	"bufio"
	"encoding/json/v2"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"
	"uuid"

	"github.com/gorilla/websocket"
)

const (
	// writeWait is how long a write may take before the connection is given up.
	writeWait = 10 * time.Second
	// pongWait is how long a browser may stay silent. It answers each ping, so
	// a connection that goes quiet for this long is gone.
	pongWait = 60 * time.Second
	// pingEvery keeps the connection busy enough for proxies to leave it open,
	// and asks the browser for the answer that proves it is still there.
	pingEvery = pongWait * 9 / 10
	// queueSize is how many events may wait for a slow browser.
	queueSize = 16
	// maxInbound is the most a browser may send in one message. It sends none.
	maxInbound = 512
)

// Event is what a browser receives: a type to switch on, and its data.
type Event struct {
	Type string `json:"type"`
	Data any    `json:"data"`
}

// Hub holds the open connections. Its zero value is not ready: use [NewHub].
type Hub struct {
	mu sync.RWMutex
	// clients are the connections of each workspace.
	clients map[uuid.UUID]map[*client]struct{}
}

func NewHub() *Hub {
	return &Hub{clients: map[uuid.UUID]map[*client]struct{}{}}
}

// client is one browser's connection.
type client struct {
	conn        *websocket.Conn
	userID      uuid.UUID
	workspaceID uuid.UUID

	send chan []byte
	done chan struct{}
	once sync.Once
}

// Serve turns the request into a WebSocket for the user's view of the
// workspace, and returns once it has closed. The caller has already checked
// that the user may see the workspace.
//
// A page may only open the socket from the application's own origin, which is
// the request's host or trusted, since the browser sends the visitor's cookies
// with the request wherever the page is from. Something that sends no Origin
// isn't a page, and has no cookies to misuse.
func (h *Hub) Serve(w http.ResponseWriter, r *http.Request, userID, workspaceID uuid.UUID, trusted string) error {
	upgrader := websocket.Upgrader{
		ReadBufferSize:  1024,
		WriteBufferSize: 4096,
		CheckOrigin:     func(r *http.Request) bool { return fromOwnOrigin(r, trusted) },
	}

	// The kernel's response writer only unwraps to its connection, where the
	// upgrader looks for a Hijack method, so it is given one.
	conn, err := upgrader.Upgrade(hijackable{w}, r, nil)
	if err != nil {
		// The upgrader has answered the request with the reason.
		return err
	}

	c := &client{
		conn:        conn,
		userID:      userID,
		workspaceID: workspaceID,
		send:        make(chan []byte, queueSize),
		done:        make(chan struct{}),
	}
	h.add(c)
	defer h.remove(c)

	written := make(chan struct{})
	go func() {
		defer close(written)
		c.write()
	}()

	c.read()
	c.stop()
	<-written

	return nil
}

// Connected lists the users who have the workspace open, so that a change can
// leave out the work of finding who may see it when there is no one to tell.
func (h *Hub) Connected(workspaceID uuid.UUID) []uuid.UUID {
	h.mu.RLock()
	defer h.mu.RUnlock()

	seen := map[uuid.UUID]struct{}{}
	var users []uuid.UUID
	for c := range h.clients[workspaceID] {
		if _, ok := seen[c.userID]; !ok {
			seen[c.userID] = struct{}{}
			users = append(users, c.userID)
		}
	}

	return users
}

// Publish sends the event to every connection that one of the users has open
// on the workspace. A connection that can't keep up is closed rather than
// skipped: its browser connects again and reloads what it shows, which is the
// only way for it to catch up on what it missed.
func (h *Hub) Publish(workspaceID uuid.UUID, users []uuid.UUID, eventType string, data any) {
	if len(users) == 0 {
		return
	}

	frame, err := json.Marshal(Event{Type: eventType, Data: data})
	if err != nil {
		slog.Warn("realtime: the event can't be encoded", "type", eventType, "error", err)

		return
	}

	wanted := make(map[uuid.UUID]struct{}, len(users))
	for _, user := range users {
		wanted[user] = struct{}{}
	}

	h.mu.RLock()
	defer h.mu.RUnlock()

	for c := range h.clients[workspaceID] {
		if _, ok := wanted[c.userID]; ok {
			c.deliver(frame)
		}
	}
}

func (h *Hub) add(c *client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if h.clients[c.workspaceID] == nil {
		h.clients[c.workspaceID] = map[*client]struct{}{}
	}
	h.clients[c.workspaceID][c] = struct{}{}
}

func (h *Hub) remove(c *client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	delete(h.clients[c.workspaceID], c)
	if len(h.clients[c.workspaceID]) == 0 {
		delete(h.clients, c.workspaceID)
	}
}

// deliver queues the frame without waiting for a slow browser.
func (c *client) deliver(frame []byte) {
	select {
	case <-c.done:
	case c.send <- frame:
	default:
		c.stop()
	}
}

// stop asks the connection to close.
func (c *client) stop() {
	c.once.Do(func() { close(c.done) })
}

// write sends the queued events and the pings, and is the only writer of the
// connection. It closes the connection when it ends.
func (c *client) write() {
	ping := time.NewTicker(pingEvery)
	defer ping.Stop()
	defer c.conn.Close()

	for {
		select {
		case <-c.done:
			_ = c.conn.WriteControl(websocket.CloseMessage,
				websocket.FormatCloseMessage(websocket.CloseGoingAway, ""), time.Now().Add(writeWait))

			return
		case frame := <-c.send:
			_ = c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.TextMessage, frame); err != nil {
				return
			}
		case <-ping.C:
			if err := c.conn.WriteControl(websocket.PingMessage, nil, time.Now().Add(writeWait)); err != nil {
				return
			}
		}
	}
}

// read throws away what the browser sends. It has to run all the same: it is
// what answers the browser's pings and sees the connection close.
func (c *client) read() {
	c.conn.SetReadLimit(maxInbound)
	_ = c.conn.SetReadDeadline(time.Now().Add(pongWait))
	c.conn.SetPongHandler(func(string) error {
		return c.conn.SetReadDeadline(time.Now().Add(pongWait))
	})

	for {
		if _, _, err := c.conn.ReadMessage(); err != nil {
			return
		}
	}
}

// fromOwnOrigin says whether a request may open the socket.
func fromOwnOrigin(r *http.Request, trusted string) bool {
	origin := r.Header.Get("Origin")
	if origin == "" {
		return true
	}

	page, err := url.Parse(origin)
	if err != nil || page.Host == "" {
		return false
	}
	if strings.EqualFold(page.Host, r.Host) {
		return true
	}

	own, err := url.Parse(trusted)

	return err == nil && own.Host != "" && strings.EqualFold(page.Scheme, own.Scheme) && strings.EqualFold(page.Host, own.Host)
}

// hijackable gives a response writer that only unwraps to its connection the
// Hijack method that the upgrader looks for.
type hijackable struct {
	http.ResponseWriter
}

func (h hijackable) Hijack() (net.Conn, *bufio.ReadWriter, error) {
	return http.NewResponseController(h.ResponseWriter).Hijack()
}
