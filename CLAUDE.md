# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Velocity.Server is the Go backend for Velocity, an issue-tracking app (Linear-style: workspaces, teams, issues, sprints, statuses, priority levels, tags). Built with Gin + GORM + PostgreSQL, auth delegated to Supabase.

## Commands

- Run with live reload: `air` (config in `.air.toml`; builds to `./tmp/main`, watches `.go`/`.tpl`/`.tmpl`/`.html`, logs build errors to `tmp/build-errors.log`)
- Run directly: `go run ./cmd`
- Build: `go build -o ./tmp/main ./cmd`
- No test suite currently exists in this repo.

Requires a `.env` file (loaded via godotenv) with: `HOST`, `DB_USER`, `PASSWORD`, `DBNAME`, `DB_PORT`, `SSLMODE`, `TIMEZONE` (Postgres connection; `PORT` is the HTTP listen port, default 5101), and `SUPABASE_URL` (or `SUPABASE_JWKS_URL` directly) for auth. Optional: `RATE_LIMIT_RPS` (default 10) and `RATE_LIMIT_BURST` (default 20) tune the per-client rate limiter. `DB_MAX_OPEN_CONNS` (default 20) and `DB_MAX_IDLE_CONNS` (default 10, capped at the open limit) size the Postgres connection pool (`internal/database/db.go`'s `configurePool`, which also recycles connections after 30 min / 5 min idle) — keep the open limit under what the database or Supabase pooler allows across all running instances. `LOG_LEVEL` (`debug|info|warn|error`, default `info`) sets the minimum log level.

`internal/config/config.go` reads the server's settings once at startup into a `config.Config` that is passed down; add a new setting there rather than calling `os.Getenv` where it is used. (`GIN_MODE` and `LOG_LEVEL` are read by the logger and middleware themselves.)

Logging uses the stdlib `log/slog` via a process-wide default logger installed by `utils.InitLogger()` (called early in `cmd/main.go`, right after `.env` is loaded). Log everywhere with the package-level `slog.Info/Warn/Error(msg, key, val, ...)` — never `log.Printf`/`fmt.Print`; there is no logger to thread through. Output format is env-driven: `JSONHandler` when `GIN_MODE=release`, `TextHandler` otherwise. The per-request access log (`internal/transport/http/middleware/request-logger.go`) is mode-aware: **development** uses Gin's default `[GIN]` line format; **release** emits a structured slog record (level by status: 5xx→Error, 4xx→Warn, else Info). Both redact `token`/`access_token` query params.

## Architecture

The layout mirrors the `argus` server. `cmd/main.go` only loads config, connects and migrates the database, and runs the router; everything else lives under `internal/`:

```
cmd/main.go                 entrypoint
internal/config/            environment → config.Config
internal/database/          Connect (db.go), Migrate (migration.go)
internal/domain/            GORM models
internal/repository/        all database queries
internal/transport/http/    router.go (package transport), handler/, middleware/
internal/helpers/           validation, permissions, notifications, realtime issue events
internal/view-models/       response shapes (package viewmodels)
internal/realtime/          WebSocket hub
internal/utils/             logger, background tasks, HTML sanitizer, Supabase admin client
internal/ctxkeys/           request-scoped context keys
```

**Dependencies are injected, never global.** There is no package-level database handle, hub or Supabase client: `registerRoutes` in `internal/transport/http/router.go` builds every repository, helper, middleware and handler and passes each one what it needs. Constructors take concrete types — there are **no interfaces yet**, deliberately; don't add them unasked.

Requests flow through these layers:

0. **`ctxkeys/`** — Keys for request-scoped values (`supabase_user_id`, `supabase_email`, `supabase_claims`, `workspace`). A leaf package that depends on nothing: it exists so `repository` can read the email claim without importing `middleware`. Never add logic here.
1. **`transport/http/handler/`** — Gin handlers (`*-handler.go`, one file per resource). Each file has an `XHandler` struct, a `NewXHandler` constructor, `Register*` methods that add its routes, and the handler methods (receiver `h`). A handler parses/validates the request, calls helpers to validate referenced entities exist and belong to the right workspace, calls repository methods to touch the DB, and writes the JSON response. Handlers never call GORM directly. Checks shared by several handlers (e.g. `requireIssueView`) live in `request-checks.go` and are reached through `h.checks`.
2. **`helpers/`** — `Validate*Existence` methods on `Validator` that look up an entity by ID (parsed from a string/param) and return it or an error, used by handlers to confirm referenced IDs (assignee, status, project, sprint, priority level, team, issue, workspace) are real before use. Access rules are methods on `Permissions`, notifications on `Notifier`, realtime issue events on `IssuePublisher`. Helpers that need no dependencies (date and JSON parsing, `WorkspaceFromContext`) stay plain functions.
3. **`repository/`** — All GORM queries live here, as one `XRepo` struct per resource holding its `db *gorm.DB`, built with `NewXRepo(db)` (receiver `r`). Uses the generic `gorm.G[domain.X](r.db)` API for most CRUD, and raw `r.db` chains for association/transaction work (e.g. `DeleteIssue` wraps tag-clearing + delete in a transaction). Functions that only work on a transaction they are handed (`HardDeleteIssuesTx`) or on a context (`WithCurrentUserCache`) are package functions. **Nothing outside this package queries the database — middleware included.** Middleware that needs data calls a repo method (`GetCurrentUser`, `GetWorkspaceForMember`, `GetMemberRole`, `GetTeamInWorkspace`); add a reusable one rather than querying inline.
4. **`domain/`** — GORM structs. Every model embeds `domain.Base` (`internal/domain/base.go`), which provides `ID` (UUID, auto-generated in `BeforeCreate`), `CreatedAt`, `UpdatedAt`, `DeletedAt` (soft delete), `CreatedByID`. New tables must be registered in `internal/database/migration.go`'s `Migrate` (AutoMigrate list) or they won't exist.

### Auth & routing

- `router.go` owns the global middleware chain and the route groups; each handler owns its own paths in its `Register*` methods. `registerRoutes` creates the groups once — `api` (`/api`), `me` (`/api/me`), `workspaces`, `workspace` (`/api/workspaces/:workspaceID`) and `team` (`.../teams/:teamId`) — and hands them to the handlers, along with the `admin` and `manager` middleware where a handler needs them. A new resource gets its own handler file, constructed and registered in `router.go`.
- Every route is under `/api`, which is gated by `middleware.SupabaseAuth(jwksURL, issuer)` and the rate limiter. `/api/signup` is no exception: it needs a verified token.
- `SupabaseAuth` verifies the bearer token against Supabase's JWKS (ES256 only), then stashes `supabase_user_id`/`supabase_email` in both the Gin context and the request context (`context.WithValue`), so downstream code reads it via `c.Request.Context().Value(...)`, not `c.Get(...)`.
- Middleware that queries the database is a method on `middleware.Access` (`WorkspaceMember`, `WorkspaceAdmin`, `TeamMember`, `TeamManager`).
- Workspace-scoped routes (`/workspaces/:workspaceID/...`) additionally go through `access.WorkspaceMember()`, attached once to the `workspace` group in `router.go`. It proves in one query (`GetWorkspaceForMember`) that the workspace **exists, is not soft-deleted, and has the caller as a member**, aborting with 404 if any of those fail — a non-member and a missing workspace are deliberately indistinguishable. It then stashes the resolved `domain.Workspace` under `ctxkeys.Workspace`.
- **Per-request caching of the caller.** `SupabaseAuth` installs a cache (`repository.WithCurrentUserCache`), so `UserRepo.GetCurrentUser` hits the database at most once per request no matter how many middleware/handlers/helpers call it — keep calling it freely rather than threading the user through. `WorkspaceMember` reads the caller's role in the same query as the membership check and seeds it (`repository.WithMemberRole`), so `GetMemberRole(ctx, <route workspace>, <caller>)` is free; any other workspace/user pair still queries. Both caches hold what was true when the request started, so a handler that changes the caller's own user row or role and then needs the new value must re-read it with a non-cached repo method.
- **Workspace-scoped handlers must read the workspace via `helpers.WorkspaceFromContext(c)`, never from the route param.** It is already validated, so there is nothing left to check and no query to repeat. Membership alone never proves a workspace is alive: `DeleteWorkspace` soft-deletes the workspace, so a bare `workspace_user` check would keep passing former members of a deleted workspace.
- **Realtime issue events must go through `helpers.IssuePublisher`** (`PublishIssues` / `PublishIssueUpdated` / `PublishIssueDeleted` / `PublishIssueFeedUpdated`, in `internal/helpers/issue-realtime-helper.go`), never `Hub.PublishToWorkspace`. They deliver only to members who pass `TeamAccess.CanViewIssue`, the same rule the REST API enforces, and `PublishIssueUpdated` sends an id-only `issue:deleted` to members who lose sight of an issue when it changes team.
- Routes outside that group which take a workspace id another way (the `/me/*` routes' `?workspaceId=`) must call `Permissions.RequireWorkspaceMembership`, which shares the same predicate.

### Security

Follows the Gin security guide. The global middleware chain in `internal/transport/http/router.go` is `RequestLogger → Recovery → SecurityHeaders → BodyLimit → CORS`, plus `SetTrustedProxies(nil)` (no proxy headers are trusted) and per-client rate limiting.

- **`middleware/security-headers.go`** (under `internal/transport/http/`) sets hardening headers on every response: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (locked all the way down since this is a pure-JSON API), and `Permissions-Policy`. `Strict-Transport-Security` is emitted **only in release mode** (`GIN_MODE=release`), since HSTS is only meaningful over the HTTPS the platform terminates.
- **Server timeouts:** `Router.Run` serves via an explicit `http.Server` with `ReadHeaderTimeout`/`ReadTimeout`/`WriteTimeout`/`IdleTimeout` (not `r.Run`), guarding the REST surface against Slowloris. These do **not** affect the realtime WebSocket: `gorilla/websocket` hijacks the connection on upgrade, after which the server deadlines no longer apply.
- **Deliberately omitted:** CSRF (auth is a Bearer `Authorization` token, never auto-attached cross-site — no CSRF vector), autotls (TLS terminated at the Render platform), and SecureJSON (CORS lockdown + Bearer auth + browser ORB already cover JSON-array hijacking).

### Conventions to follow when adding a resource

- Handler functions return uniform error JSON: `{"error": "..."}` with `http.StatusBadRequest` for invalid input/refs, `404` for missing resource, `500` for internal/db errors, `401`/`403` for auth failures.
- Partial updates (see `UpdateIssue` in `internal/transport/http/handler/issue-handler.go`) bind into `map[string]json.RawMessage` and build a `map[string]any` of only the fields present in the request body, so omitted fields are left untouched and explicit `null` clears optional fields. Reuse the `helpers.ParseRequired*JSON`/`helpers.ParseOptional*JSON`/`helpers.IsJSONNull` helper pattern (`internal/helpers/json-parse-helper.go`) for this — these are shared across handlers, not local to any one resource.
- Cross-entity references on update/create must be re-validated to belong to the same workspace (compare `WorkspaceID`), not just to exist.
- File naming is kebab-case (`issue-handler.go`, `priority-level-repo.go`, `status-type-helper.go` etc.), one resource per file within each layer. In `domain/`, that means **one type per file** — an entity and its enum live apart (`workspace-user.go` / `workspace-role.go`, `notification.go` / `notification-type.go`, `status.go` / `status-type.go`).
