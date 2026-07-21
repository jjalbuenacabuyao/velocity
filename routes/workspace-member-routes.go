package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
	"github.com/jjalbuenacabuyao/velocity/middleware"
)

func registerWorkspaceMemberRoutes(workspace *gin.RouterGroup) {
	workspace.GET("/members", api.GetWorkspaceMembers)
	workspace.POST("/members", middleware.WorkspaceAdmin(), api.AddWorkspaceMember)
	workspace.PATCH("/members/:userId", middleware.WorkspaceAdmin(), api.UpdateWorkspaceMemberRole)
	workspace.DELETE("/members/:userId", middleware.WorkspaceAdmin(), api.RemoveWorkspaceMember)
}
