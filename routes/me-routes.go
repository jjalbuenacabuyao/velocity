package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
)

func registerMeRoutes(rg *gin.RouterGroup) {
	rg.GET("", api.GetCurrentUser)
	rg.PATCH("", api.UpdateCurrentUser)
	rg.DELETE("", api.DeleteCurrentUser)
	rg.GET("/workspaces", api.GetCurrentUserWorkspaces)
	rg.GET("/teams", api.GetTeamsByWorkspaceAndUserID)
	rg.GET("/team-roles", api.GetMyTeamRoles)
	rg.GET("/issues/list", api.GetMyIssuesList)
	rg.GET("/issues/summary", api.GetMyIssuesSummary)
	rg.GET("/views", api.GetMyViews)
	rg.POST("/views", api.CreateMyView)
	rg.PATCH("/views/:viewId", api.UpdateMyView)
	rg.DELETE("/views/:viewId", api.DeleteMyView)
}
