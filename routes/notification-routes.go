package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
)

func registerNotificationRoutes(workspace *gin.RouterGroup) {
	workspace.GET("/notifications", api.GetNotifications)
	workspace.PATCH("/notifications/:id/read", api.MarkNotificationRead)
	workspace.PATCH("/notifications/read-all", api.MarkAllNotificationsRead)
}
