package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
	"github.com/jjalbuenacabuyao/velocity/middleware"
)

func registerWorkspaceRoutes(rg *gin.RouterGroup) {
	rg.POST("", api.CreateWorkspace)

	workspace := rg.Group("/:workspaceID", middleware.WorkspaceMember())
	workspace.GET("", api.GetWorkspaceByID)
	workspace.PATCH("", middleware.WorkspaceAdmin(), api.UpdateWorkspace)
	workspace.DELETE("", middleware.WorkspaceAdmin(), api.DeleteWorkspace)

	registerTeamRoutes(workspace)
	registerIssueRoutes(workspace)
	registerRealtimeRoutes(workspace)
	registerNotificationRoutes(workspace)
	registerPriorityLevelRoutes(workspace)
	registerStatusRoutes(workspace)
	registerSprintStatusRoutes(workspace)
	registerWorkspaceMemberRoutes(workspace)
	registerProjectRoutes(workspace)
	registerTagRoutes(workspace)
	registerPageRoutes(workspace)
}
