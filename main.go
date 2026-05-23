package main

import (
	"log"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
	"github.com/jjalbuenacabuyao/velocity/database"
)

func main() {
  err := database.InitDB()
  if err != nil {
    log.Fatalf("Failed to connect to database: %v", err)
  }

  r := gin.Default()

  users := r.Group("/api/users") 
  {
    users.GET("/:id", api.GetUserByID)
  }

  r.Run(":8080")
}