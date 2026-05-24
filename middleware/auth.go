package middleware

import (
	"context"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

const (
	SupabaseUserIDKey = "supabase_user_id"
	SupabaseEmailKey  = "supabase_email"
	SupabaseClaimsKey = "supabase_claims"
)

const (
	SupabaseUserIDContextKey = SupabaseUserIDKey
	SupabaseEmailContextKey  = SupabaseEmailKey
)

func SupabaseAuth(jwtSecret string) gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			abortUnauthorized(c, "Missing authorization header")
			return
		}

		tokenString, ok := strings.CutPrefix(authHeader, "Bearer ")
		if !ok || strings.TrimSpace(tokenString) == "" {
			abortUnauthorized(c, "Invalid authorization header")
			return
		}

		claims := jwt.MapClaims{}
		token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (any, error) {
			if token.Method.Alg() != jwt.SigningMethodHS256.Alg() {
				return nil, jwt.ErrTokenSignatureInvalid
			}

			return []byte(jwtSecret), nil
		})
		if err != nil || !token.Valid {
			abortUnauthorized(c, "Invalid or expired token")
			return
		}

		sub, ok := claims["sub"].(string)
		if !ok || sub == "" || claims["role"] != "authenticated" {
			abortUnauthorized(c, "Invalid authenticated user token")
			return
		}

		c.Set(SupabaseUserIDKey, sub)
		if email, ok := claims["email"].(string); ok && email != "" {
			c.Set(SupabaseEmailKey, email)
			c.Request = c.Request.WithContext(context.WithValue(c.Request.Context(), SupabaseEmailContextKey, email))
		}
		c.Set(SupabaseClaimsKey, claims)
		c.Request = c.Request.WithContext(context.WithValue(c.Request.Context(), SupabaseUserIDContextKey, sub))

		c.Next()
	}
}

func abortUnauthorized(c *gin.Context, message string) {
	c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": message})
}
