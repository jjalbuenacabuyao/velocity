package middleware

import (
	"fmt"
	"log/slog"
	"regexp"
	"time"

	"github.com/gin-gonic/gin"
)

// sensitiveQueryParams matches credential-bearing query params so their values
// are redacted from access logs. The WebSocket route authenticates via ?token=
// (browsers cannot set headers on the upgrade), so without this the Supabase JWT
// would land in the access log verbatim.
var sensitiveQueryParams = regexp.MustCompile(`(?i)((?:^|[?&])(?:token|access_token)=)[^&]*`)

func redactSensitiveParams(path string) string {
	return sensitiveQueryParams.ReplaceAllString(path, "${1}<redacted>")
}

func RequestLogger() gin.HandlerFunc {
	if gin.Mode() == gin.ReleaseMode {
		return structuredRequestLogger()
	}
	return ginDefaultRequestLogger()
}

func ginDefaultRequestLogger() gin.HandlerFunc {
	return gin.LoggerWithFormatter(func(param gin.LogFormatterParams) string {
		latency := param.Latency
		if latency > time.Minute {
			latency = latency.Truncate(time.Second)
		}

		errMsg := ""
		if param.ErrorMessage != "" {
			errMsg = " | " + param.ErrorMessage
		}

		return fmt.Sprintf("[GIN] %v | %3d | %13v | %15s | %-7s %q%s\n",
			param.TimeStamp.Format("2006/01/02 - 15:04:05"),
			param.StatusCode,
			latency,
			param.ClientIP,
			param.Method,
			redactSensitiveParams(param.Path),
			errMsg,
		)
	})
}

func structuredRequestLogger() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		path := c.Request.URL.RequestURI()

		c.Next()

		latency := time.Since(start)
		if latency > time.Minute {
			latency = latency.Truncate(time.Second)
		}

		status := c.Writer.Status()

		attrs := []any{
			"status", status,
			"method", c.Request.Method,
			"path", redactSensitiveParams(path),
			"latency", latency.String(),
			"ip", c.ClientIP(),
		}
		if errMsg := c.Errors.ByType(gin.ErrorTypePrivate).String(); errMsg != "" {
			attrs = append(attrs, "error", errMsg)
		}

		switch {
		case status >= 500:
			slog.Error("request", attrs...)
		case status >= 400:
			slog.Warn("request", attrs...)
		default:
			slog.Info("request", attrs...)
		}
	}
}
