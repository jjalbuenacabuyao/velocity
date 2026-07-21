package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
	"github.com/jjalbuenacabuyao/velocity/middleware"
)

func registerTagRoutes(workspace *gin.RouterGroup) {
	workspace.GET("/tags", api.GetTagsByWorkspaceID)
	workspace.POST("/tags", middleware.WorkspaceAdmin(), api.CreateTag)
	workspace.PATCH("/tags/:tagId", middleware.WorkspaceAdmin(), api.UpdateTag)
	workspace.DELETE("/tags/:tagId", middleware.WorkspaceAdmin(), api.DeleteTag)
}
