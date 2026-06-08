package main

import (
	"log"
	"os"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/gin-gonic/gin/binding"
	"github.com/go-playground/validator/v10"
	"github.com/jjalbuenacabuyao/velocity/api"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/middleware"
	"github.com/jjalbuenacabuyao/velocity/validators"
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

	if v, ok := binding.Validator.Engine().(*validator.Validate); ok {
		v.RegisterValidation("validStatusID", validators.ValidStatusID)
		v.RegisterValidation("validAssigneeID", validators.ValidAssigneeID)
		v.RegisterValidation("validPriorityLevelID", validators.ValidPriorityLevelID)
		v.RegisterValidation("validProjectID", validators.ValidProjectID)
		v.RegisterValidation("validWorkspaceMembers", validators.ValidWorkspaceMembers)
		v.RegisterValidation("validTeamIds", validators.ValidTeamIDs)
	}

	public := r.Group("/api")
	registerPublicRoutes(public)

	private := r.Group("/api")
	private.Use(middleware.SupabaseAuth(jwksURL))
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
	registerStatusTypeRoutes(rg.Group("/status-types"))
}

func registerMeRoutes(rg *gin.RouterGroup) {
	rg.GET("", api.GetCurrentUser)
	rg.GET("/workspaces", api.GetCurrentUserWorkspaces)
	rg.GET("/teams", api.GetTeamsByWorkspaceAndUserID)
}

func registerUserRoutes(rg *gin.RouterGroup) {
	rg.GET("/:id", api.GetUserByID)
}

func registerWorkspaceRoutes(rg *gin.RouterGroup) {
	rg.POST("", api.CreateWorkspace)

	workspace := rg.Group("/:workspaceID", middleware.WorkspaceMember())
	workspace.GET("", api.GetWorkspaceByID)
	workspace.GET("/priority-levels", api.GetPriorityLevelsByWorkspaceID)
	workspace.POST("/priority-levels", api.CreatePriorityLevel)

	workspace.GET("/statuses", api.GetStatusesByWorkspaceID)
	workspace.POST("/statuses", api.CreateStatus)

	workspace.GET("/members", api.GetMembersByWorkspaceID)

	workspace.GET("/projects", api.GetProjectsByWorkspaceID)

	workspace.GET("/tags", api.GetTagsByWorkspaceID)

	workspace.GET("/teams", api.GetTeamsByWorkspaceID)
	workspace.POST("/teams", api.Createteam)
}

func registerStatusTypeRoutes(rg *gin.RouterGroup) {
	rg.GET("", api.GetStatusTypes)
}
