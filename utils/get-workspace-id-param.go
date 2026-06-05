package utils

import (
	"errors"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)


func GetWorkspaceIDParam(c *gin.Context) (uuid.UUID, error) {
	param := c.Param("workspaceID")
	if param == "" {
		return uuid.UUID{}, errors.New("Invalid workspace id")
	}

	wID, err := uuid.Parse(param)
	if err != nil {
		return uuid.UUID{}, err
	}

	return wID, nil
}