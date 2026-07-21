package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/realtime"
)

func registerRealtimeRoutes(workspace *gin.RouterGroup) {
	workspace.GET("/ws", realtime.DefaultHub.HandleConnection)
}
