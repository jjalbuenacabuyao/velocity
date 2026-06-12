package utils

import (
	"errors"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

func GetParamByKey(c *gin.Context, key string) (uuid.UUID, error) {
	param := c.Param(key)
	if param == "" {
		return uuid.UUID{}, errors.New("Invalid workspace id")
	}

	wID, err := uuid.Parse(param)
	if err != nil {
		return uuid.UUID{}, err
	}

	return wID, nil
}
