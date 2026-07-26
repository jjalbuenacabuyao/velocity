package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
)

func registerProjectRoutes(workspace *gin.RouterGroup) {
	workspace.GET("/projects", api.GetProjectsByWorkspaceID)
	workspace.GET("/projects/:projectId", api.GetProjectByID)
	workspace.GET("/projects/:projectId/issues", api.GetIssuesByProjectID)
	workspace.GET("/projects/:projectId/issues/list", api.GetProjectIssuesList)
	workspace.GET("/projects/:projectId/issues/summary", api.GetProjectIssuesSummary)
	workspace.POST("/projects", api.CreateProject)
	workspace.PATCH("/projects/:projectId", api.UpdateProject)
	workspace.DELETE("/projects/:projectId", api.DeleteProject)
}
