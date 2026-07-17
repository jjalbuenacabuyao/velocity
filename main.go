package main

import (
	"log"
	"os"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/middleware"
	"github.com/jjalbuenacabuyao/velocity/realtime"
	"github.com/jjalbuenacabuyao/velocity/utils"
	"github.com/joho/godotenv"
)

func main() {
	err := godotenv.Load()
	if err != nil {
		log.Fatalf("error loading .env file: %v", err)
	}

	err = database.InitDB()
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	jwksURL := os.Getenv("SUPABASE_JWKS_URL")
	if jwksURL == "" {
		supabaseURL := strings.TrimRight(os.Getenv("SUPABASE_URL"), "/")
		if supabaseURL == "" {
			log.Fatal("SUPABASE_URL or SUPABASE_JWKS_URL is required")
		}
		jwksURL = supabaseURL + "/auth/v1/.well-known/jwks.json"
	}

	r := gin.Default()
	// No reverse proxy in front; keeps X-Forwarded-For from spoofing IP-keyed
	// rate limit buckets. Trust the proxy's address here if one is ever added.
	r.SetTrustedProxies(nil)

	rps := utils.GetEnvFloat("RATE_LIMIT_RPS", 10)
	burst := utils.GetEnvInt("RATE_LIMIT_BURST", 20)

	public := r.Group("/api")
	public.Use(middleware.RateLimit(rps, burst, middleware.RateLimitKeyByIP))
	registerPublicRoutes(public)

	private := r.Group("/api")
	private.Use(middleware.SupabaseAuth(jwksURL), middleware.RateLimit(rps, burst, middleware.RateLimitKeyByUserOrIP))
	registerPrivateRoutes(private)

	r.Run(":5101")
}

func registerPublicRoutes(rg *gin.RouterGroup) {
	rg.POST("/signup", api.Signup)
}

func registerPrivateRoutes(rg *gin.RouterGroup) {
	registerMeRoutes(rg.Group("/me"))
	registerUserRoutes(rg.Group("/users"))
	registerWorkspaceRoutes(rg.Group("/workspaces"))
}

func registerMeRoutes(rg *gin.RouterGroup) {
	rg.GET("", api.GetCurrentUser)
	rg.PATCH("", api.UpdateCurrentUser)
	rg.GET("/workspaces", api.GetCurrentUserWorkspaces)
	rg.GET("/teams", api.GetTeamsByWorkspaceAndUserID)
	rg.GET("/issues", api.GetMyIssues)
	rg.GET("/views", api.GetMyViews)
	rg.POST("/views", api.CreateMyView)
	rg.PATCH("/views/:viewId", api.UpdateMyView)
	rg.DELETE("/views/:viewId", api.DeleteMyView)
}

func registerUserRoutes(rg *gin.RouterGroup) {
	rg.GET("/:id", api.GetUserByID)
}

func registerWorkspaceRoutes(rg *gin.RouterGroup) {
	rg.POST("", api.CreateWorkspace)

	workspace := rg.Group("/:workspaceID", middleware.WorkspaceMember())
	workspace.GET("", api.GetWorkspaceByID)
	workspace.PATCH("", middleware.WorkspaceAdmin(), api.UpdateWorkspace)
	workspace.DELETE("", middleware.WorkspaceAdmin(), api.DeleteWorkspace)

	workspace.GET("/teams/:teamId/issues", api.GetIssuesByTeamID)
	workspace.GET("/teams/:teamId/projects", api.GetProjectsByTeamID)
	workspace.GET("/teams/:teamId/projects/progress", api.GetProjectsWithDoneAndIssueCountByTeamID)

	workspace.GET("/teams/:teamId", api.GetTeamByID)
	workspace.GET("/teams/:teamId/members", api.GetTeamMembers)
	workspace.POST("/teams/:teamId/members", middleware.TeamManager(), api.AddTeamMember)
	workspace.DELETE("/teams/:teamId/members/:userId", middleware.TeamManager(), api.RemoveTeamMember)
	workspace.PATCH("/teams/:teamId", middleware.TeamManager(), api.UpdateTeam)
	workspace.PATCH("/teams/:teamId/leader", middleware.TeamManager(), api.SetTeamLeader)

	workspace.GET("/teams/:teamId/views", api.GetViewsByTeamID)
	workspace.POST("/teams/:teamId/views", api.CreateView)
	workspace.PATCH("/teams/:teamId/views/:viewId", api.UpdateView)
	workspace.DELETE("/teams/:teamId/views/:viewId", api.DeleteView)
	
	workspace.GET("/issues", api.SearchWorkspaceIssues)
	workspace.GET("/issues/:issueId", api.GetIssueByID)
	workspace.GET("/issues/:issueId/sub-issues", api.GetSubIssues)
	workspace.GET("/issues/:issueId/blocked-by", api.GetBlockedByIssues)
	workspace.GET("/issues/:issueId/blocking", api.GetBlockingIssues)
	workspace.GET("/issues/:issueId/activities", api.GetIssueActivities)
	workspace.GET("/issues/:issueId/comments", api.GetIssueComments)
	workspace.POST("/issues", api.CreateIssue)
	workspace.POST("/issues/:issueId/comments", api.CreateComment)
	workspace.PATCH("/issues/:issueId", api.UpdateIssue)
	workspace.PATCH("/issues/:issueId/comments/:commentId", api.UpdateComment)
	workspace.PATCH("/issues/:issueId/dependencies", api.UpdateIssueDependencies) // updating blockers and blockings
	workspace.DELETE("/issues/:issueId", api.DeleteIssue)
	workspace.DELETE("/issues/:issueId/comments/:commentId", api.DeleteComment)

	workspace.GET("/issues/:issueId/subscription", api.GetIssueSubscription)
	workspace.POST("/issues/:issueId/subscription", api.SubscribeToIssue)
	workspace.DELETE("/issues/:issueId/subscription", api.UnsubscribeFromIssue)

	workspace.GET("/ws", realtime.DefaultHub.HandleConnection)

	workspace.GET("/notifications", api.GetNotifications)
	workspace.PATCH("/notifications/:id/read", api.MarkNotificationRead)
	workspace.PATCH("/notifications/read-all", api.MarkAllNotificationsRead)

	workspace.GET("/priority-levels", api.GetPriorityLevelsByWorkspaceID)
	workspace.POST("/priority-levels", middleware.WorkspaceAdmin(), api.CreatePriorityLevel)
	workspace.PATCH("/priority-levels/:priorityId", middleware.WorkspaceAdmin(), api.UpdatePriorityLevel)
	workspace.DELETE("/priority-levels/:priorityId", middleware.WorkspaceAdmin(), api.DeletePriorityLevel)

	workspace.GET("/statuses", api.GetStatusesByWorkspaceID)
	workspace.POST("/statuses", middleware.WorkspaceAdmin(), api.CreateStatus)
	workspace.PATCH("/statuses/:statusId", middleware.WorkspaceAdmin(), api.UpdateStatus)
	workspace.DELETE("/statuses/:statusId", middleware.WorkspaceAdmin(), api.DeleteStatus)

	workspace.GET("/sprint-statuses", api.GetSprintStatusesByWorkspaceID)
	workspace.POST("/sprint-statuses", middleware.WorkspaceAdmin(), api.CreateSprintStatus)
	workspace.PATCH("/sprint-statuses/:sprintStatusId", middleware.WorkspaceAdmin(), api.UpdateSprintStatus)
	workspace.DELETE("/sprint-statuses/:sprintStatusId", middleware.WorkspaceAdmin(), api.DeleteSprintStatus)

	workspace.GET("/members", api.GetWorkspaceMembers)
	workspace.POST("/members", middleware.WorkspaceAdmin(), api.AddWorkspaceMember)
	workspace.PATCH("/members/:userId", middleware.WorkspaceAdmin(), api.UpdateWorkspaceMemberRole)
	workspace.DELETE("/members/:userId", middleware.WorkspaceAdmin(), api.RemoveWorkspaceMember)

	workspace.GET("/projects", api.GetProjectsByWorkspaceID)
	workspace.GET("/projects/:projectId", api.GetProjectByID)
	workspace.GET("/projects/:projectId/issues", api.GetIssuesByProjectID)
	workspace.POST("/projects", middleware.WorkspaceAdmin(), api.CreateProject)
	workspace.PATCH("/projects/:projectId", middleware.WorkspaceAdmin(), api.UpdateProject)
	workspace.DELETE("/projects/:projectId", middleware.WorkspaceAdmin(), api.DeleteProject)

	workspace.GET("/teams/:teamId/sprints", api.GetSprintsByTeamID)
	workspace.POST("/teams/:teamId/sprints", api.CreateSprint)
	workspace.PATCH("/teams/:teamId/sprints/:sprintId", api.UpdateSprint)
	workspace.DELETE("/teams/:teamId/sprints/:sprintId", api.DeleteSprint)

	workspace.GET("/tags", api.GetTagsByWorkspaceID)
	workspace.POST("/tags", middleware.WorkspaceAdmin(), api.CreateTag)
	workspace.PATCH("/tags/:tagId", middleware.WorkspaceAdmin(), api.UpdateTag)
	workspace.DELETE("/tags/:tagId", middleware.WorkspaceAdmin(), api.DeleteTag)

	workspace.GET("/teams", api.GetTeamsByWorkspaceID)
	workspace.POST("/teams", api.Createteam)
}
