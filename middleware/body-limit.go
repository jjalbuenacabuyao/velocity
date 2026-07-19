package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// BodyLimit caps the number of bytes read from a request body. Handlers that read
// the body (ShouldBindJSON) get a 413 once the limit is exceeded instead of
// buffering an unbounded payload. The WebSocket upgrade and other bodyless
// requests are unaffected since the reader is only consulted when the body is read.
func BodyLimit(maxBytes int64) gin.HandlerFunc {
	return func(c *gin.Context) {
		if c.Request.Body != nil {
			c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBytes)
		}
		c.Next()
	}
}
