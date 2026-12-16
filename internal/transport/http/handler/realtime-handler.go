package handler

import (
	"log/slog"
	"net/http"
	"slices"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"github.com/jjalbuenacabuyao/velocity/internal/realtime"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
)

type RealtimeHandler struct {
	hub      *realtime.Hub
	userRepo *repository.UserRepo
	upgrader websocket.Upgrader
}

// NewRealtimeHandler accepts WebSocket handshakes from trustedOrigins, and from
// non-browser clients that send no Origin at all.
func NewRealtimeHandler(hub *realtime.Hub, userRepo *repository.UserRepo, trustedOrigins []string) *RealtimeHandler {
	return &RealtimeHandler{
		hub:      hub,
		userRepo: userRepo,
		upgrader: websocket.Upgrader{
			CheckOrigin: func(r *http.Request) bool {
				origin := r.Header.Get("Origin")
				return origin == "" || slices.Contains(trustedOrigins, origin)
			},
		},
	}
}

// Register adds the WebSocket route to the workspace group.
func (h *RealtimeHandler) Register(r gin.IRouter) {
	r.GET("/ws", h.HandleConnection)
}

func (h *RealtimeHandler) HandleConnection(c *gin.Context) {
	currentUser, err := h.userRepo.GetCurrentUser(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}

	workspaceID, err := uuid.Parse(c.Param("workspaceID"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	conn, err := h.upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		slog.Warn("realtime: failed to upgrade websocket connection", "err", err)
		return
	}

	h.hub.Serve(conn, currentUser.ID, workspaceID)
}
