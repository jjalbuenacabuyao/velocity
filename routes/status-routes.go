package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
	"github.com/jjalbuenacabuyao/velocity/middleware"
)

func registerStatusRoutes(workspace *gin.RouterGroup) {
	workspace.GET("/statuses", api.GetStatusesByWorkspaceID)
	workspace.POST("/statuses", middleware.WorkspaceAdmin(), api.CreateStatus)
	workspace.PATCH("/statuses/:statusId", middleware.WorkspaceAdmin(), api.UpdateStatus)
	workspace.DELETE("/statuses/:statusId", middleware.WorkspaceAdmin(), api.DeleteStatus)
}
