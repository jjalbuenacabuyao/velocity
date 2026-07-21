package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
	"github.com/jjalbuenacabuyao/velocity/middleware"
)

func registerSprintStatusRoutes(workspace *gin.RouterGroup) {
	workspace.GET("/sprint-statuses", api.GetSprintStatusesByWorkspaceID)
	workspace.POST("/sprint-statuses", middleware.WorkspaceAdmin(), api.CreateSprintStatus)
	workspace.PATCH("/sprint-statuses/:sprintStatusId", middleware.WorkspaceAdmin(), api.UpdateSprintStatus)
	workspace.DELETE("/sprint-statuses/:sprintStatusId", middleware.WorkspaceAdmin(), api.DeleteSprintStatus)
}
