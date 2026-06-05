package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
	"github.com/jjalbuenacabuyao/velocity/utils"
)

func GetProjectsByWorkspaceID(c *gin.Context) {
  wID, err := utils.GetWorkspaceIDParam(c)
  if err != nil {
    c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid workspace id"})
		return
  }

  p, err := repo.GetProjectsByWorkspaceID(c.Request.Context(), wID)
  if err != nil {
    c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
  }

  c.JSON(http.StatusOK, p)
}