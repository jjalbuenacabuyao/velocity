package utils

import (
	"log/slog"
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
		slog.Warn("invalid env value, using default", "key", key, "value", raw, "default", fallback)
		return fallback
	}
	return value
}