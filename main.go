package main

import (
	"log"
	"os"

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

	jwtSecret := os.Getenv("SUPABASE_JWT_SECRET")
	if jwtSecret == "" {
		log.Fatal("SUPABASE_JWT_SECRET is required")
	}

	r := gin.Default()
	r.Use(gin.Logger())
	r.Use(gin.Recovery())

	public := r.Group("/api")
	{
		public.POST("/signup", api.Signup)
	}

	private := r.Group("/api")
	private.Use(middleware.SupabaseAuth(jwtSecret))
	{
		users := private.Group("/users")
		{
			users.GET("/:id", api.GetUserByID)
		}
	}

	r.Run(":5101")
}
