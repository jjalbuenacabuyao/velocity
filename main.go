package main

import (
	"log"
	"os"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/middleware"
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
	r.Use(gin.Logger())
	r.Use(gin.Recovery())

	public := r.Group("/api")
	{
		public.POST("/signup", api.Signup)
	}

	private := r.Group("/api")
	private.Use(middleware.SupabaseAuth(jwksURL))
	{
		me := private.Group("/me")
		{
			me.GET("", api.GetCurrentUser)
			me.GET("/workspaces", api.GetCurrentUserWorkspaces)
		}

		users := private.Group("/users")
		{
			users.GET("/:id", api.GetUserByID)
		}

		workspaces := private.Group("/workspaces")
		{
			workspaces.GET("/:workspaceID/priority-levels", api.GetPriorityLevelsByWorkspaceID)
			workspaces.GET("/:workspaceID/statuses", api.GetStatusesByWorkspaceID)
			workspaces.GET("/:workspaceID/members", api.GetMembersByWorkspaceID)
			workspaces.POST("", api.CreateWorkspace)
		}

		statusTypes := private.Group("/status-types")
		{
			statusTypes.GET("", api.GetStatusTypes)
		}
	}

	r.Run(":5101")
}
