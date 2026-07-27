package utils

import (
	"os"
	"strings"
)

// GetTrustedOrigins parses the comma-separated TRUSTED_ORIGINS env var into a slice of allowed frontend origins (e.g. "https://app.vercel.app,http://localhost:4200").
func GetTrustedOrigins() []string {
	raw := os.Getenv("TRUSTED_ORIGINS")
	if raw == "" {
		return nil
	}

	origins := make([]string, 0)
	for _, part := range strings.Split(raw, ",") {
		if origin := strings.TrimSpace(part); origin != "" {
			origins = append(origins, origin)
		}
	}
	return origins
}
