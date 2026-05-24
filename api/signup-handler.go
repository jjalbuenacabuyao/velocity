package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/models"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func Signup(c *gin.Context) {
  type CreateUserRequest struct {
		FirstName string `json:"firstName" binding:"required,alpha"`
		LastName  string `json:"lastName" binding:"required,alpha"`
		Email     string `json:"email" binding:"required,email"`
	}

  var req CreateUserRequest
  if err := c.ShouldBindJSON(&req); err != nil {
    c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
    return
  }

  userModel := models.User{
    FirstName: req.FirstName,
    LastName: req.LastName,
    Email: req.Email,
  }

  user, err := repo.CreateUser(c.Request.Context(), userModel)
  if err != nil {
    c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		return
  }

  c.JSON(http.StatusOK, user)
}