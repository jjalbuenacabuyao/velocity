package utils

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"os"
	"strings"
	"time"
)

const (
	supabaseRequestTimeout = 10 * time.Second

	// Generous enough for a full page of storage listings; only exists so a
	// misbehaving response can't be read into memory unbounded.
	supabaseMaxResponseBytes = 4 << 20
)

var supabaseHTTPClient = &http.Client{Timeout: supabaseRequestTimeout}

// supabaseConfig holds the service-role credentials for the Admin and Storage
// APIs, which share a base URL and authentication scheme.
type supabaseConfig struct {
	baseURL        string
	serviceRoleKey string
}

// supabaseAdminConfig reads the service-role credentials from the environment.
// It reports ok=false (with a warning naming the skipped action) when either is
// missing, so local development without the service-role key still works — the
// app DB row is deleted either way, only the Supabase-side cleanup is skipped.
func supabaseAdminConfig(action string, logArgs ...any) (supabaseConfig, bool) {
	serviceRoleKey := os.Getenv("SUPABASE_SERVICE_ROLE_KEY")
	if serviceRoleKey == "" {
		slog.Warn("SUPABASE_SERVICE_ROLE_KEY not set; skipping "+action, logArgs...)
		return supabaseConfig{}, false
	}

	baseURL := strings.TrimRight(os.Getenv("SUPABASE_URL"), "/")
	if baseURL == "" {
		slog.Warn("SUPABASE_URL not set; skipping "+action, logArgs...)
		return supabaseConfig{}, false
	}

	return supabaseConfig{baseURL: baseURL, serviceRoleKey: serviceRoleKey}, true
}

// supabaseAPIError is a non-2xx response. It carries the status code so callers
// can treat specific ones as success (e.g. 404 on a delete).
type supabaseAPIError struct {
	StatusCode int
	Status     string
	Body       string
}

func (e *supabaseAPIError) Error() string {
	return fmt.Sprintf("supabase api request failed: %s: %s", e.Status, e.Body)
}

// doSupabaseAdminRequest performs a service-role authenticated call and returns
// the response body. A nil body sends no payload; a non-nil one is sent as JSON.
func doSupabaseAdminRequest(ctx context.Context, cfg supabaseConfig, method, url string, body []byte) ([]byte, error) {
	reqCtx, cancel := context.WithTimeout(ctx, supabaseRequestTimeout)
	defer cancel()

	var payload io.Reader
	if body != nil {
		payload = bytes.NewReader(body)
	}

	req, err := http.NewRequestWithContext(reqCtx, method, url, payload)
	if err != nil {
		return nil, err
	}
	req.Header.Set("apikey", cfg.serviceRoleKey)
	req.Header.Set("Authorization", "Bearer "+cfg.serviceRoleKey)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}

	resp, err := supabaseHTTPClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	responseBody, readErr := io.ReadAll(io.LimitReader(resp.Body, supabaseMaxResponseBytes))

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, &supabaseAPIError{
			StatusCode: resp.StatusCode,
			Status:     resp.Status,
			Body:       strings.TrimSpace(string(responseBody)),
		}
	}

	if readErr != nil {
		return nil, readErr
	}

	return responseBody, nil
}

// DeleteSupabaseAuthUser permanently removes the Supabase auth identity via the
// Admin API. It is a no-op (with a warning) when the service-role credentials
// are not configured.
//
// A 404 from Supabase is treated as success: the auth user is already gone,
// which is the state we want.
func DeleteSupabaseAuthUser(ctx context.Context, supabaseUserID string) error {
	cfg, ok := supabaseAdminConfig("auth deletion", "supabaseUserID", supabaseUserID)
	if !ok {
		return nil
	}

	url := fmt.Sprintf("%s/auth/v1/admin/users/%s", cfg.baseURL, supabaseUserID)

	if _, err := doSupabaseAdminRequest(ctx, cfg, http.MethodDelete, url, nil); err != nil {
		var apiErr *supabaseAPIError
		if errors.As(err, &apiErr) && apiErr.StatusCode == http.StatusNotFound {
			return nil
		}
		return err
	}

	return nil
}
