package utils

import (
	"log"
	"os"
	"strconv"
)

func GetEnvInt(key string, fallback int) int {
	raw := os.Getenv(key)
	if raw == "" {
		return fallback
	}
	value, err := strconv.Atoi(raw)
	if err != nil || value <= 0 {
		log.Printf("invalid %s=%q, using default %v", key, raw, fallback)
		return fallback
	}
	return value
}