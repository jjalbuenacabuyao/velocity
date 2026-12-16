package handler

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
	"gorm.io/gorm"
)

type ActivityHandler struct {
	activityRepo *repository.ActivityRepo
	issueRepo    *repository.IssueRepo
	checks       requestChecks
}

func NewActivityHandler(
	activityRepo *repository.ActivityRepo,
	issueRepo *repository.IssueRepo,
	userRepo *repository.UserRepo,
	permissions *helpers.Permissions,
) *ActivityHandler {
	return &ActivityHandler{
		activityRepo: activityRepo,
		issueRepo:    issueRepo,
		checks:       requestChecks{userRepo: userRepo, permissions: permissions},
	}
}

// Register adds the issue activity route to the workspace group.
func (h *ActivityHandler) Register(r gin.IRouter) {
	g := r.Group("/issues/:issueId")
	g.GET("/activities", h.GetIssueActivities)
}

func (h *ActivityHandler) GetIssueActivities(c *gin.Context) {
	issueID, err := uuid.Parse(c.Param("issueId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	workspace, err := helpers.WorkspaceFromContext(c)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	issue, err := h.issueRepo.GetIssueByID(c.Request.Context(), issueID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	if issue.WorkspaceID != workspace.ID {
		c.JSON(http.StatusNotFound, gin.H{"error": "Issue not found"})
		return
	}

	if ok := h.checks.requireIssueView(c, workspace.ID, issue); !ok {
		return
	}

	activities, err := h.activityRepo.GetActivitiesByIssueID(c.Request.Context(), issueID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
	}

	c.JSON(http.StatusOK, activities)
}
