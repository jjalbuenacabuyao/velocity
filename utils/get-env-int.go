package utils

import (
	"log/slog"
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
		slog.Warn("invalid env value, using default", "key", key, "value", raw, "default", fallback)
		return fallback
	}
	return value
}