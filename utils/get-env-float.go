package utils

import (
	"log"
	"os"
	"strconv"
)

func GetEnvFloat (key string, fallback float64) float64 {
	raw := os.Getenv(key)
	if raw == "" {
		return fallback
	}
	value, err := strconv.ParseFloat(raw, 64)
	if err != nil || value <= 0 {
		log.Printf("invalid %s=%q, using default %v", key, raw, fallback)
		return fallback
	}
	return value
}