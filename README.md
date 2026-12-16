# Velocity.Server

The Go backend for **Velocity**, a project management web app (workspaces,
teams, projects, sprints, issues — Linear-style).

Gin + GORM + PostgreSQL, with authentication delegated to Supabase. It serves a
JSON REST API under `/api` and the realtime WebSocket that pushes notification,
issue and sprint updates to connected clients.

## How the pieces fit together

Velocity is three separate services:

| Piece | Repo | Responsibility |
| --- | --- | --- |
| **Backend** | `Velocity.Server` (this repo) | REST API + realtime WebSocket |
| **Frontend** | `Velocity.Client` | Angular SPA |
| **Supabase** | hosted project | Authentication and file Storage **only** |

Two distinct datastores are in play, which is easy to trip over:

- **PostgreSQL** — this service's own database, holding every application table.
  Not Supabase's Postgres.
- **Supabase** — issues the JWTs this service verifies, and hosts the Storage
  buckets the browser uploads to directly. This service never handles file bytes;
  it only stores metadata and deletes objects with the service-role key.

## Prerequisites

- **Go 1.26.2+** (see `go.mod`)
- A **PostgreSQL** database, reachable with the credentials below
- A **Supabase project** (shared with the frontend)

## Environment variables

Copy `.env.example` to `.env` for local development — `godotenv` loads it at
startup. In hosted environments (Render and most PaaS) variables are injected
into the process directly and no `.env` file is needed; a missing file is not an
error.

### PostgreSQL — all required

The DSN is assembled from these in `internal/config/config.go`:

| Variable | Notes |
| --- | --- |
| `HOST` | database host |
| `DB_USER` | database user |
| `PASSWORD` | database password |
| `DBNAME` | database name |
| `DB_PORT` | usually `5432` |
| `SSLMODE` | `require` for managed Postgres, `disable` for a local instance |
| `TIMEZONE` | e.g. `UTC` |

### Supabase auth

| Variable | Required | Notes |
| --- | --- | --- |
| `SUPABASE_URL` | yes* | Project URL. The JWKS URL and the expected token issuer are both derived from it. |
| `SUPABASE_JWKS_URL` | no | Overrides the derived JWKS URL. Startup fails only if **both** this and `SUPABASE_URL` are unset. |
| `SUPABASE_SERVICE_ROLE_KEY` | recommended | Needed to delete Supabase auth users and purge their Storage objects (`avatars`, `issue-attachments`, `comment-attachments`). Without it, database rows are still removed but the files are orphaned. **Secret — never expose it to the browser.** |

### CORS

| Variable | Notes |
| --- | --- |
| `TRUSTED_ORIGINS` | Comma-separated frontend origins, no trailing slash. Include `http://localhost:4200` for local dev and the deployed frontend origin in production. Unset means **no** origin is allowed, so every browser request fails. |

### Platform and tuning — all optional

| Variable | Default | Notes |
| --- | --- | --- |
| `PORT` | `5101` | Provided automatically by Render. The `5101` default is what the frontend dev proxy expects. |
| `GIN_MODE` | debug | Set to `release` in production: switches logs to JSON, quietens Gin, and enables the `Strict-Transport-Security` header. |
| `LOG_LEVEL` | `info` | `debug` \| `info` \| `warn` \| `error` |
| `RATE_LIMIT_RPS` | `10` | Per-client request rate, keyed by user or IP |
| `RATE_LIMIT_BURST` | `20` | Burst allowance |
| `MAX_BODY_BYTES` | `4194304` (4 MiB) | Request body cap. Must stay above the 2 MiB thumbnail cap. |

## Development

```bash
go mod download
cp .env.example .env      # then fill in real values

go tool air               # live reload (air is a tool dependency in go.mod)
# or
go run ./cmd              # plain run, no reload
```

The server listens on `http://localhost:5101` by default, which is exactly what
the frontend's `proxy.conf.json` targets — so with both running, the SPA on
`localhost:4200` reaches the API with no CORS involved.

`go tool air` is configured by `.air.toml`: it builds to `./tmp/main`, watches
`.go`/`.tpl`/`.tmpl`/`.html`, and writes build errors to `tmp/build-errors.log`.

### Database schema

There is no migration tool and no manual migration step. `database.Migrate()`
runs GORM's `AutoMigrate` over every registered model at boot, then adds the
issue-list indexes that struct tags cannot express. You only need to create an
**empty database** — the tables appear on first start.

A new model must be added to the `AutoMigrate` list in
`internal/database/migration.go`, or its table will never be created.

### Tests

This repo currently has no test suite.

## Production

```bash
go build -o ./tmp/main ./cmd
./tmp/main
```

Production checklist:

1. **`GIN_MODE=release`** — JSON logging, no debug output, HSTS enabled.
2. **`TRUSTED_ORIGINS`** — must list the deployed frontend origin, or every API
   call and the WebSocket handshake is rejected.
3. **`PORT`** — leave it to the platform; the server binds `0.0.0.0:$PORT`.
4. **`SUPABASE_SERVICE_ROLE_KEY`** — set it as a secret so account deletion also
   cleans up auth users and Storage objects.
5. **Postgres over TLS** — `SSLMODE=require` for any managed database.

TLS is terminated by the platform; the server speaks plain HTTP behind it and
trusts no proxy headers (`SetTrustedProxies(nil)`).

### Deploying on Render

The `.env.example` defaults assume Render with its managed Postgres:

- Create the Postgres instance first and copy the values from its **Connections**
  panel into `HOST` / `DB_USER` / `PASSWORD` / `DBNAME` / `DB_PORT`, with
  `SSLMODE=require`.
- Create a Web Service from this repo. Build command `go build -o ./tmp/main ./cmd`,
  start command `./tmp/main`.
- Set every variable above under the service's **Environment** settings. Do not
  commit a `.env` — it is gitignored.
- Render injects `PORT`; don't override it.

### Security posture

Worth knowing before changing the middleware chain
(`RequestLogger → Recovery → SecurityHeaders → BodyLimit → CORS`):

- Auth is a Bearer token verified against Supabase's JWKS (ES256 only), so there
  is no CSRF vector and no CSRF middleware.
- Explicit `http.Server` timeouts guard the REST surface against Slowloris. They
  do not apply to the WebSocket, which hijacks the connection on upgrade and
  manages its own write deadlines.
- Hardening headers are set on every response; HSTS only in release mode, since
  it is meaningful only over the platform's HTTPS.
