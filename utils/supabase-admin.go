package utils

import (
	"context"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"os"
	"strings"
	"time"
)

// DeleteSupabaseAuthUser permanently removes the Supabase auth identity via the
// Admin API. It is a no-op (with a warning) when SUPABASE_SERVICE_ROLE_KEY is not
// configured, so local development without the service-role key still works — the
// app DB row is deleted either way, only the auth user is left orphaned.
//
// A 404 from Supabase is treated as success: the auth user is already gone, which
// is the state we want.
func DeleteSupabaseAuthUser(ctx context.Context, supabaseUserID string) error {
	serviceRoleKey := os.Getenv("SUPABASE_SERVICE_ROLE_KEY")
	if serviceRoleKey == "" {
		slog.Warn("SUPABASE_SERVICE_ROLE_KEY not set; skipping auth deletion", "supabaseUserID", supabaseUserID)
		return nil
	}

	baseURL := strings.TrimRight(os.Getenv("SUPABASE_URL"), "/")
	if baseURL == "" {
		slog.Warn("SUPABASE_URL not set; skipping auth deletion", "supabaseUserID", supabaseUserID)
		return nil
	}

	url := fmt.Sprintf("%s/auth/v1/admin/users/%s", baseURL, supabaseUserID)

	reqCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(reqCtx, http.MethodDelete, url, nil)
	if err != nil {
		return err
	}
	req.Header.Set("apikey", serviceRoleKey)
	req.Header.Set("Authorization", "Bearer "+serviceRoleKey)

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusNotFound {
		return nil
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 1024))
		return fmt.Errorf("supabase admin delete failed: %s: %s", resp.Status, strings.TrimSpace(string(body)))
	}

	return nil
}
