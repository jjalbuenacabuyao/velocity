package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
)

func RegisterPrivateRoutes(rg *gin.RouterGroup) {
	rg.POST("/signup", api.Signup)

	registerMeRoutes(rg.Group("/me"))
	registerUserRoutes(rg.Group("/users"))
	registerWorkspaceRoutes(rg.Group("/workspaces"))
}
