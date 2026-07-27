package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/api"
)

func registerIssueRoutes(workspace *gin.RouterGroup) {
	workspace.GET("/issues", api.SearchWorkspaceIssues)
	workspace.POST("/issues", api.CreateIssue)

	issue := workspace.Group("/issues/:issueId")
	issue.GET("", api.GetIssueByID)
	issue.GET("/sub-issues", api.GetSubIssues)
	issue.GET("/blocked-by", api.GetBlockedByIssues)
	issue.GET("/blocking", api.GetBlockingIssues)
	issue.GET("/activities", api.GetIssueActivities)
	issue.GET("/comments", api.GetIssueComments)
	issue.POST("/comments", api.CreateComment)
	issue.GET("/attachments", api.GetIssueAttachments)
	issue.POST("/attachments", api.CreateIssueAttachments)
	issue.PATCH("", api.UpdateIssue)
	issue.PATCH("/comments/:commentId", api.UpdateComment)
	issue.PATCH("/dependencies", api.UpdateIssueDependencies) // updating blockers and blockings
	issue.DELETE("", api.DeleteIssue)
	issue.DELETE("/comments/:commentId", api.DeleteComment)
	issue.DELETE("/attachments/:attachmentId", api.DeleteIssueAttachment)

	issue.GET("/subscription", api.GetIssueSubscription)
	issue.POST("/subscription", api.SubscribeToIssue)
	issue.DELETE("/subscription", api.UnsubscribeFromIssue)
}
