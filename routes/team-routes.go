package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
	"github.com/jjalbuenacabuyao/velocity/middleware"
)

func registerTeamRoutes(workspace *gin.RouterGroup) {
	workspace.GET("/teams", api.GetTeamsByWorkspaceID)
	workspace.POST("/teams", api.CreateTeam)

	team := workspace.Group("/teams/:teamId", middleware.TeamMember())
	team.GET("", api.GetTeamByID)
	team.GET("/members", api.GetTeamMembers)
	team.POST("/members", middleware.TeamManager(), api.AddTeamMember)
	team.PATCH("/members/:userId/role", middleware.TeamManager(), api.SetTeamMemberRole)
	team.DELETE("/members/:userId", middleware.TeamManager(), api.RemoveTeamMember)
	team.PATCH("", middleware.TeamManager(), api.UpdateTeam)
	team.DELETE("", middleware.WorkspaceAdmin(), api.DeleteTeam)

	team.GET("/issues", api.GetIssuesByTeamID)
	team.GET("/issues/list", api.GetTeamIssuesList)
	team.GET("/issues/summary", api.GetTeamIssuesSummary)
	team.GET("/projects", api.GetProjectsByTeamID)
	team.GET("/projects/progress", api.GetProjectsWithDoneAndIssueCountByTeamID)

	team.GET("/pages", api.GetTeamPages)
	team.POST("/pages", api.CreateTeamPage)

	team.GET("/views", api.GetViewsByTeamID)
	team.POST("/views", api.CreateView)
	team.PATCH("/views/:viewId", api.UpdateView)
	team.DELETE("/views/:viewId", api.DeleteView)

	team.GET("/sprints", api.GetSprintsByTeamID)
	team.GET("/sprints/progress", api.GetSprintsWithDoneAndIssueCountByTeamID)
	team.POST("/sprints", middleware.TeamManager(), api.CreateSprint)
	team.PATCH("/sprints/:sprintId", middleware.TeamManager(), api.UpdateSprint)
	team.DELETE("/sprints/:sprintId", middleware.TeamManager(), api.DeleteSprint)
}
