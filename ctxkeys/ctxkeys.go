// Package ctxkeys holds the keys for request-scoped values that middleware
// stashes and later layers read back.
package ctxkeys

// Keys for the identity SupabaseAuth resolves from the bearer token. Each is
// set on both the gin context and the request context.
const (
	SupabaseUserID = "supabase_user_id"
	SupabaseEmail  = "supabase_email"
	SupabaseClaims = "supabase_claims"
)

const Workspace = "workspace"
