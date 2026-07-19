package middleware

import (
	"fmt"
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

// RequestLogger is a drop-in replacement for gin's default logger that scrubs
// sensitive query params (see sensitiveQueryParams) from the logged path. The
// line format mirrors gin's default (minus color) since gin does not export its
// formatter for reuse.
func RequestLogger() gin.HandlerFunc {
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
