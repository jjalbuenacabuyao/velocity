package main

import (
	"log/slog"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/middleware"
	"github.com/jjalbuenacabuyao/velocity/routes"
	"github.com/jjalbuenacabuyao/velocity/utils"
	"github.com/joho/godotenv"
)

func main() {
	// Load .env if present. In hosted environments (e.g. Render) env vars are
	// injected into the process directly and no .env file exists, so a missing
	// file is not an error.
	_ = godotenv.Load()

	utils.InitLogger()

	err := database.InitDB()
	if err != nil {
		slog.Error("failed to connect to database", "err", err)
		os.Exit(1)
	}

	supabaseURL := strings.TrimRight(os.Getenv("SUPABASE_URL"), "/")

	jwksURL := os.Getenv("SUPABASE_JWKS_URL")
	if jwksURL == "" {
		if supabaseURL == "" {
			slog.Error("SUPABASE_URL or SUPABASE_JWKS_URL is required")
			os.Exit(1)
		}
		jwksURL = supabaseURL + "/auth/v1/.well-known/jwks.json"
	}

	issuer := ""
	if supabaseURL != "" {
		issuer = supabaseURL + "/auth/v1"
	}

	r := gin.New()
	r.Use(middleware.RequestLogger(), gin.Recovery(), middleware.SecurityHeaders())
	r.SetTrustedProxies(nil)

	maxBodyBytes := int64(utils.GetEnvInt("MAX_BODY_BYTES", 4*1024*1024))
	r.Use(middleware.BodyLimit(maxBodyBytes))

	r.Use(cors.New(cors.Config{
		AllowOrigins:     utils.GetTrustedOrigins(),
		AllowMethods:     []string{"GET", "POST", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Authorization", "Content-Type"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	rps := utils.GetEnvFloat("RATE_LIMIT_RPS", 10)
	burst := utils.GetEnvInt("RATE_LIMIT_BURST", 20)

	private := r.Group("/api")
	private.Use(middleware.SupabaseAuth(jwksURL, issuer), middleware.RateLimit(rps, burst, middleware.RateLimitKeyByUserOrIP))
	routes.RegisterPrivateRoutes(private)

	// Render (and most PaaS) assign the web port via PORT and expect the app to
	// bind to it; fall back to 5101 for local dev.
	port := os.Getenv("PORT")
	if port == "" {
		port = "5101"
	}

	// Explicit timeouts guard the REST surface against slow-request (Slowloris)
	// attacks that Go's default zero-timeout server is exposed to. The realtime
	// WebSocket route is unaffected: gorilla/websocket hijacks the connection on
	// upgrade, after which these http.Server deadlines no longer apply (the hub's
	// writePump manages its own per-write deadlines).
	srv := &http.Server{
		Addr:              "0.0.0.0:" + port,
		Handler:           r,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		slog.Error("server failed", "err", err)
		os.Exit(1)
	}
}
