package velocity

import (
	"log"

	"github.com/jjalbuenacabuyao/velocity/database"
)

func main() {
  err := database.InitDB()
  if err != nil {
    log.Fatalf("Failed to connect to database: %v", err)
  }
}