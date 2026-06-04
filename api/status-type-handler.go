package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func GetStatusTypes(c *gin.Context) {
  stsTypes, err := repo.GetStatusTypes(c.Request.Context())
  if err != nil {
    c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
  }

  c.JSON(http.StatusOK, stsTypes)
}