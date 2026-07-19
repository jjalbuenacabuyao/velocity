package main

import (
	"log"
	"os"
	"strings"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/middleware"
	"github.com/jjalbuenacabuyao/velocity/realtime"
	"github.com/jjalbuenacabuyao/velocity/utils"
	"github.com/joho/godotenv"
)

func main() {
	// Load .env if present. In hosted environments (e.g. Render) env vars are
	// injected into the process directly and no .env file exists, so a missing
	// file is not an error.
	_ = godotenv.Load()

	err := database.InitDB()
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

	// The browser client is served from a different origin (see TRUSTED_ORIGINS),
	// so allow those origins to make credentialed cross-origin API calls.
	r.Use(cors.New(cors.Config{
		AllowOrigins:     utils.GetTrustedOrigins(),
		AllowMethods:     []string{"GET", "POST", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Authorization", "Content-Type"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	rps := utils.GetEnvFloat("RATE_LIMIT_RPS", 10)
	burst := utils.GetEnvInt("RATE_LIMIT_BURST", 20)

	public := r.Group("/api")
	public.Use(middleware.RateLimit(rps, burst, middleware.RateLimitKeyByIP))
	registerPublicRoutes(public)

	private := r.Group("/api")
	private.Use(middleware.SupabaseAuth(jwksURL), middleware.RateLimit(rps, burst, middleware.RateLimitKeyByUserOrIP))
	registerPrivateRoutes(private)

	// Render (and most PaaS) assign the web port via PORT and expect the app to
	// bind to it; fall back to 5101 for local dev.
	port := os.Getenv("PORT")
	if port == "" {
		port = "5101"
	}
	r.Run("0.0.0.0:" + port)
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
	rg.GET("/team-roles", api.GetMyTeamRoles)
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

	workspace.GET("/teams", api.GetTeamsByWorkspaceID)
	workspace.POST("/teams", api.Createteam)

	team := workspace.Group("/teams/:teamId", middleware.TeamMember())
	team.GET("", api.GetTeamByID)
	team.GET("/members", api.GetTeamMembers)
	team.POST("/members", middleware.TeamManager(), api.AddTeamMember)
	team.PATCH("/members/:userId/role", middleware.TeamManager(), api.SetTeamMemberRole)
	team.DELETE("/members/:userId", middleware.TeamManager(), api.RemoveTeamMember)
	team.PATCH("", middleware.TeamManager(), api.UpdateTeam)

	team.GET("/issues", api.GetIssuesByTeamID)
	team.GET("/projects", api.GetProjectsByTeamID)
	team.GET("/projects/progress", api.GetProjectsWithDoneAndIssueCountByTeamID)

	team.GET("/views", api.GetViewsByTeamID)
	team.POST("/views", api.CreateView)
	team.PATCH("/views/:viewId", api.UpdateView)
	team.DELETE("/views/:viewId", api.DeleteView)

	team.GET("/sprints", api.GetSprintsByTeamID)
	team.GET("/sprints/progress", api.GetSprintsWithDoneAndIssueCountByTeamID)
	team.POST("/sprints", middleware.TeamManager(), api.CreateSprint)
	team.PATCH("/sprints/:sprintId", middleware.TeamManager(), api.UpdateSprint)
	team.DELETE("/sprints/:sprintId", middleware.TeamManager(), api.DeleteSprint)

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
	workspace.POST("/projects", api.CreateProject)
	workspace.PATCH("/projects/:projectId", api.UpdateProject)
	workspace.DELETE("/projects/:projectId", api.DeleteProject)

	workspace.GET("/tags", api.GetTagsByWorkspaceID)
	workspace.POST("/tags", middleware.WorkspaceAdmin(), api.CreateTag)
	workspace.PATCH("/tags/:tagId", middleware.WorkspaceAdmin(), api.UpdateTag)
	workspace.DELETE("/tags/:tagId", middleware.WorkspaceAdmin(), api.DeleteTag)
}
