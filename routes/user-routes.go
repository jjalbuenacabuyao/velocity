package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
)

func registerUserRoutes(rg *gin.RouterGroup) {
	rg.GET("/:id", api.GetUserByID)
}
