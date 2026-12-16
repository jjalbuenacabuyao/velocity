// Package config reads the server's settings from the environment.
package config

import (
	"errors"
	"fmt"
	"log/slog"
	"os"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	// Port is the HTTP listen port.
	Port string

	DatabaseDSN    string
	DBMaxOpenConns int
	DBMaxIdleConns int

	// SupabaseURL is the project URL without a trailing slash.
	SupabaseURL            string
	SupabaseServiceRoleKey string
	// JWKSURL serves the public keys that verify Supabase's JWTs.
	JWKSURL string
	// JWTIssuer is the required iss claim; empty skips the check.
	JWTIssuer string

	// TrustedOrigins are the frontend origins allowed to call the API and open
	// the realtime WebSocket.
	TrustedOrigins []string
	MaxBodyBytes   int64
	RateLimitRPS   float64
	RateLimitBurst int
}

const (
	PortKey = "PORT"

	DBHostKey         = "HOST"
	DBUserKey         = "DB_USER"
	DBPasswordKey     = "PASSWORD"
	DBNameKey         = "DBNAME"
	DBPortKey         = "DB_PORT"
	DBSSLModeKey      = "SSLMODE"
	DBTimezoneKey     = "TIMEZONE"
	DBMaxOpenConnsKey = "DB_MAX_OPEN_CONNS"
	DBMaxIdleConnsKey = "DB_MAX_IDLE_CONNS"

	SupabaseURLKey            = "SUPABASE_URL"
	SupabaseJWKSURLKey        = "SUPABASE_JWKS_URL"
	SupabaseServiceRoleKeyKey = "SUPABASE_SERVICE_ROLE_KEY"

	TrustedOriginsKey = "TRUSTED_ORIGINS"
	MaxBodyBytesKey   = "MAX_BODY_BYTES"
	RateLimitRPSKey   = "RATE_LIMIT_RPS"
	RateLimitBurstKey = "RATE_LIMIT_BURST"
)

const (
	// defaultPort is what the frontend dev proxy expects. Render and most PaaS
	// assign the port through PORT instead.
	defaultPort = "5101"
	// Paths Supabase Auth serves under the project URL.
	issuerPath = "/auth/v1"
	jwksPath   = "/auth/v1/.well-known/jwks.json"
)

// LoadDotEnv loads .env if present. In hosted environments (e.g. Render) env
// vars are injected into the process directly and no .env file exists, so a
// missing file is not an error.
func LoadDotEnv() {
	_ = godotenv.Load()
}

// Load builds the Config from the process environment.
func Load() (Config, error) {
	supabaseURL := strings.TrimRight(os.Getenv(SupabaseURLKey), "/")

	jwksURL := os.Getenv(SupabaseJWKSURLKey)
	if jwksURL == "" {
		if supabaseURL == "" {
			return Config{}, errors.New("SUPABASE_URL or SUPABASE_JWKS_URL is required")
		}
		jwksURL = supabaseURL + jwksPath
	}

	issuer := ""
	if supabaseURL != "" {
		issuer = supabaseURL + issuerPath
	}

	port := os.Getenv(PortKey)
	if port == "" {
		port = defaultPort
	}

	maxOpen := getEnvInt(DBMaxOpenConnsKey, 20)

	return Config{
		Port: port,

		DatabaseDSN:    databaseDSN(),
		DBMaxOpenConns: maxOpen,
		DBMaxIdleConns: min(getEnvInt(DBMaxIdleConnsKey, 10), maxOpen),

		SupabaseURL:            supabaseURL,
		SupabaseServiceRoleKey: os.Getenv(SupabaseServiceRoleKeyKey),
		JWKSURL:                jwksURL,
		JWTIssuer:              issuer,

		TrustedOrigins: trustedOrigins(),
		MaxBodyBytes:   int64(getEnvInt(MaxBodyBytesKey, 4*1024*1024)),
		RateLimitRPS:   getEnvFloat(RateLimitRPSKey, 10),
		RateLimitBurst: getEnvInt(RateLimitBurstKey, 20),
	}, nil
}

func databaseDSN() string {
	return fmt.Sprintf(
		"host=%s user=%s password=%s dbname=%s port=%s sslmode=%s TimeZone=%s",
		os.Getenv(DBHostKey),
		os.Getenv(DBUserKey),
		os.Getenv(DBPasswordKey),
		os.Getenv(DBNameKey),
		os.Getenv(DBPortKey),
		os.Getenv(DBSSLModeKey),
		os.Getenv(DBTimezoneKey),
	)
}

// trustedOrigins parses the comma-separated TRUSTED_ORIGINS env var into a
// slice of allowed frontend origins (e.g.
// "https://app.vercel.app,http://localhost:4200").
func trustedOrigins() []string {
	raw := os.Getenv(TrustedOriginsKey)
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

func getEnvInt(key string, fallback int) int {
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

func getEnvFloat(key string, fallback float64) float64 {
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
