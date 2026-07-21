package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
	"github.com/jjalbuenacabuyao/velocity/middleware"
)

func registerPriorityLevelRoutes(workspace *gin.RouterGroup) {
	workspace.GET("/priority-levels", api.GetPriorityLevelsByWorkspaceID)
	workspace.POST("/priority-levels", middleware.WorkspaceAdmin(), api.CreatePriorityLevel)
	workspace.PATCH("/priority-levels/:priorityId", middleware.WorkspaceAdmin(), api.UpdatePriorityLevel)
	workspace.DELETE("/priority-levels/:priorityId", middleware.WorkspaceAdmin(), api.DeletePriorityLevel)
}
