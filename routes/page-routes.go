package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
)

// Detail, update and delete live on the workspace group for both scopes — the
// page row already knows which team it belongs to, and the handlers re-check
// team membership themselves via helpers.ResolvePageAccess. The team-scoped
// list and create hang off the team group in team-routes.go instead, where
// TeamMember() gates them.
func registerPageRoutes(workspace *gin.RouterGroup) {
	workspace.GET("/pages", api.GetWorkspacePages)
	workspace.POST("/pages", api.CreatePage)
	workspace.GET("/pages/:pageId", api.GetPageByID)
	workspace.PATCH("/pages/:pageId", api.UpdatePage)
	workspace.DELETE("/pages/:pageId", api.DeletePage)
}
