package utils

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"
)

const (
	supabaseRequestTimeout = 10 * time.Second
	supabaseMaxResponseBytes = 4 << 20
)

// SupabaseClient calls the Supabase Admin and Storage APIs with the
// service-role key.
type SupabaseClient struct {
	baseURL        string
	serviceRoleKey string
	http           *http.Client
}

// NewSupabaseClient takes the project URL without a trailing slash. Either
// value may be empty, in which case the cleanup calls are skipped with a warning.
func NewSupabaseClient(baseURL, serviceRoleKey string) *SupabaseClient {
	return &SupabaseClient{
		baseURL:        baseURL,
		serviceRoleKey: serviceRoleKey,
		http:           &http.Client{Timeout: supabaseRequestTimeout},
	}
}

// configured reports whether the admin credentials are set, warning that action
// is being skipped when they are not.
func (s *SupabaseClient) configured(action string, logArgs ...any) bool {
	if s.serviceRoleKey == "" {
		slog.Warn("SUPABASE_SERVICE_ROLE_KEY not set; skipping "+action, logArgs...)
		return false
	}

	if s.baseURL == "" {
		slog.Warn("SUPABASE_URL not set; skipping "+action, logArgs...)
		return false
	}

	return true
}

type supabaseAPIError struct {
	StatusCode int
	Status     string
	Body       string
}

func (e *supabaseAPIError) Error() string {
	return fmt.Sprintf("supabase api request failed: %s: %s", e.Status, e.Body)
}

func (s *SupabaseClient) doAdminRequest(ctx context.Context, method, url string, body []byte) ([]byte, error) {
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
	req.Header.Set("apikey", s.serviceRoleKey)
	req.Header.Set("Authorization", "Bearer "+s.serviceRoleKey)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}

	resp, err := s.http.Do(req)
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
func (s *SupabaseClient) DeleteSupabaseAuthUser(ctx context.Context, supabaseUserID string) error {
	if !s.configured("auth deletion", "supabaseUserID", supabaseUserID) {
		return nil
	}

	url := fmt.Sprintf("%s/auth/v1/admin/users/%s", s.baseURL, supabaseUserID)

	if _, err := s.doAdminRequest(ctx, http.MethodDelete, url, nil); err != nil {
		var apiErr *supabaseAPIError
		if errors.As(err, &apiErr) && apiErr.StatusCode == http.StatusNotFound {
			return nil
		}
		return err
	}

	return nil
}
