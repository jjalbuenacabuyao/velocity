package utils

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
)

const (
	storageListPageSize    = 100
	storageDeleteBatchSize = 100

	// Every bucket nests at most two levels under the user prefix
	// (`<uid>/<issueId>/<file>`). The cap only stops a pathological or
	// adversarial layout from recursing without bound.
	storageMaxPrefixDepth = 8
)

// userStorageBuckets are the buckets users upload into. All key objects by the
// Supabase auth uid as the first path segment — `<uid>/<issueId>/<file>` for
// attachments and `<uid>/avatar.jpg` for avatars — so everything a user owns
// lives under a single prefix in each.
var userStorageBuckets = []string{"comment-attachments", "issue-attachments", "avatars"}

// storageEntry is one row of a Storage list response. Supabase returns
// pseudo-directories alongside objects and distinguishes them by a null id.
type storageEntry struct {
	Name string  `json:"name"`
	ID   *string `json:"id"`
}

// PurgeSupabaseUserFiles removes every object belonging to the given auth user
// from the buckets they can upload to. It is a no-op (with a warning) when the
// service-role credentials are not configured.
//
// Every bucket is attempted even if an earlier one fails, so one bucket erroring
// cannot silently leave the others behind; the failures are returned joined.
func PurgeSupabaseUserFiles(ctx context.Context, supabaseUserID string) error {
	cfg, ok := supabaseAdminConfig("storage purge", "supabaseUserID", supabaseUserID)
	if !ok {
		return nil
	}

	prefix := supabaseUserID + "/"

	var errs []error
	for _, bucket := range userStorageBuckets {
		paths, err := listStorageObjects(ctx, cfg, bucket, prefix, 0)
		if err != nil {
			errs = append(errs, fmt.Errorf("list %q: %w", bucket, err))
			continue
		}

		// No uploads is the normal case for most users, not an error.
		if len(paths) == 0 {
			continue
		}

		if err := removeStorageObjects(ctx, cfg, bucket, paths); err != nil {
			errs = append(errs, fmt.Errorf("remove from %q: %w", bucket, err))
		}
	}

	return errors.Join(errs...)
}

// RemoveSupabaseObjects deletes the given exact object paths from a bucket with
// the service-role key, which bypasses Storage RLS. Attachments can be removed
// by anyone with edit access on the issue, not only their uploader, so the
// deletion cannot happen in the remover's browser — RLS scopes every object to
// its uploader's folder.
//
// It is a no-op (with a warning) when the service-role credentials are not
// configured, matching PurgeSupabaseUserFiles: the app DB row is deleted either
// way, only the Supabase-side cleanup is skipped.
func RemoveSupabaseObjects(ctx context.Context, bucket string, paths []string) error {
	if len(paths) == 0 {
		return nil
	}

	cfg, ok := supabaseAdminConfig("storage object deletion", "bucket", bucket)
	if !ok {
		return nil
	}

	return removeStorageObjects(ctx, cfg, bucket, paths)
}

// listStorageObjects returns the full object paths under prefix. The Storage
// list API is not recursive — it reports nested folders as entries with a null
// id — so each folder is walked in turn.
func listStorageObjects(ctx context.Context, cfg supabaseConfig, bucket, prefix string, depth int) ([]string, error) {
	if depth > storageMaxPrefixDepth {
		return nil, fmt.Errorf("prefix %q nested deeper than %d levels", prefix, storageMaxPrefixDepth)
	}

	endpoint := fmt.Sprintf("%s/storage/v1/object/list/%s", cfg.baseURL, url.PathEscape(bucket))

	var paths []string
	var folders []string

	for offset := 0; ; offset += storageListPageSize {
		body, err := json.Marshal(map[string]any{
			"prefix": prefix,
			"limit":  storageListPageSize,
			"offset": offset,
		})
		if err != nil {
			return nil, err
		}

		response, err := doSupabaseAdminRequest(ctx, cfg, http.MethodPost, endpoint, body)
		if err != nil {
			return nil, err
		}

		var entries []storageEntry
		if err := json.Unmarshal(response, &entries); err != nil {
			return nil, fmt.Errorf("decode listing for %q: %w", prefix, err)
		}

		for _, entry := range entries {
			if entry.ID == nil {
				folders = append(folders, prefix+entry.Name+"/")
				continue
			}
			paths = append(paths, prefix+entry.Name)
		}

		if len(entries) < storageListPageSize {
			break
		}
	}

	for _, folder := range folders {
		nested, err := listStorageObjects(ctx, cfg, bucket, folder, depth+1)
		if err != nil {
			return nil, err
		}
		paths = append(paths, nested...)
	}

	return paths, nil
}

// removeStorageObjects deletes the given exact object paths, in batches so one
// request can't grow unbounded for a heavy uploader.
func removeStorageObjects(ctx context.Context, cfg supabaseConfig, bucket string, paths []string) error {
	endpoint := fmt.Sprintf("%s/storage/v1/object/%s", cfg.baseURL, url.PathEscape(bucket))

	for start := 0; start < len(paths); start += storageDeleteBatchSize {
		batch := paths[start:min(start+storageDeleteBatchSize, len(paths))]

		body, err := json.Marshal(map[string][]string{"prefixes": batch})
		if err != nil {
			return err
		}

		if _, err := doSupabaseAdminRequest(ctx, cfg, http.MethodDelete, endpoint, body); err != nil {
			return err
		}
	}

	return nil
}
