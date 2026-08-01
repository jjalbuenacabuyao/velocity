# Velocity.Client

The Angular frontend for **Velocity**, a project management web app (workspaces,
teams, projects, sprints, issues — Linear-style).

Angular 22 (standalone components, zoneless signals) + TanStack Query, Tailwind
CSS v4 and a local spartan/ui component library.

## How the pieces fit together

Velocity is three separate services:

| Piece | Repo | Responsibility |
| --- | --- | --- |
| **Frontend** | `Velocity.Client` (this repo) | UI, served as a static SPA |
| **Backend** | `Velocity.Server` | REST API under `/api` + the realtime WebSocket |
| **Supabase** | hosted project | Authentication and file Storage **only** |

Application data lives in the backend's own PostgreSQL database — *not* in
Supabase. Supabase issues the JWT that the client attaches to every API request,
and hosts the Storage buckets that avatars and attachments upload to directly
from the browser.

## Prerequisites

- **Node.js** `^22.22.3 || ^24.15.0 || >=26.0.0` (required by Angular CLI 22)
- **pnpm** (the repo has a `pnpm-lock.yaml`, and the Vercel build runs `pnpm build`)
- A running **Velocity.Server** on `http://localhost:5101` — see that repo's README
- A **Supabase project** (see [Supabase setup](#supabase-setup))

## Environment variables

| Variable | Purpose |
| --- | --- |
| `PUBLIC_API_BASE_URL` | Absolute origin of the backend. **Leave empty for local development** so requests stay relative and go through the dev-server proxy. Set it to the deployed backend origin (e.g. `https://your-backend.onrender.com`) in production. |
| `PUBLIC_SUPABASE_URL` | Supabase project URL |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable (anon) key |

All three are **publishable**, browser-visible values — no secrets belong here.

For local development put them in a `.env` file at the repo root (see
`.env.example`):

```env
PUBLIC_API_BASE_URL=
PUBLIC_SUPABASE_URL=https://your-project.supabase.co
PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

### How they reach the app

`scripts/write-runtime-config.mjs` resolves each value in the order
**`process.env` → `.env` → built-in defaults**, then writes
`src/environments/environment.ts` and `environment.development.ts`. It is wired
to the `prestart`, `prebuild` and `prewatch` npm hooks, so it runs automatically
before `pnpm start`, `pnpm build` and `pnpm watch`.

Two consequences worth knowing:

- **Run `pnpm start` / `pnpm build`, not bare `ng serve` / `ng build`.** Calling
  the CLI directly skips the hook, so the generated environment files keep
  whatever values they were last written with.
- The generated files are **committed** to the repo. They carry working
  publishable defaults, which is why a fresh clone boots without a `.env` at
  all. Never hand-edit them; change `.env` (or the deployment's env vars) and
  re-run a build.

`apiBaseUrl` is consumed by the `base-url` HTTP interceptor
(`src/app/_core/interceptors/base-url.ts`), which prefixes every `/api` request,
and by `realtime-socket.ts` to derive the WebSocket URL.

## Development

```bash
pnpm install
pnpm start          # http://localhost:4200
```

The dev server proxies `/api/**` to `http://localhost:5101` (`proxy.conf.json`).
The proxy sets `ws: true`, so the realtime WebSocket at
`/api/workspaces/:workspaceId/ws` is forwarded too — live notifications and
issue/sprint updates all travel over that single connection.

This is why `PUBLIC_API_BASE_URL` should stay **empty** locally: requests are
relative, the proxy forwards them, and you avoid CORS entirely.

### Other commands

```bash
pnpm test                       # Vitest + jsdom via @angular/build:unit-test
pnpm test -- --watch=false --include src/app/path/to/file.spec.ts
pnpm build                      # production build
pnpm watch                      # rebuild on change, development configuration
npx eslint .                    # angular-eslint + typescript-eslint
npx prettier . --write          # format before committing
```

Use the Angular CLI to scaffold (`ng generate component ...`) so new files match
the project's schematics.

## Supabase setup

Both the frontend and the backend point at the same Supabase project.

### Authentication

**Email confirmation must be OFF** (*Authentication → Sign In / Providers →
Email → Confirm email*). After `supabase.auth.signUp`, `signup.ts` expects the
new account to already hold a session so it can provision the app-DB row via
`POST /api/signup` before the workspace guards run. With confirmation enabled
there is no session at that point and signup fails.

Under *Authentication → URL Configuration*, set **Site URL** to the frontend
origin (`http://localhost:4200` locally, the deployed origin in production).

### Storage buckets

Three **public** buckets are required:

| Bucket | Used for | Object key |
| --- | --- | --- |
| `avatars` | user profile pictures | `<auth-uid>/avatar.jpg` |
| `issue-attachments` | issue attachments | `<auth-uid>/<issueId>/<uuid>-<filename>` |
| `comment-attachments` | comment attachments | `<auth-uid>/<commentId>/<uuid>-<filename>` |

Every key starts with the uploader's auth uid, so the RLS policies on
`storage.objects` scope `insert`/`select`/`update`/`delete` to
`(storage.foldername(name))[1] = auth.uid()::text`. All four verbs are needed:
attachments upload over TUS (resumable), which reads and patches its own upload
record. The attachment buckets use a 20 MB file size limit, matching
`MaxAttachmentBytes` on the server and `MAX_ATTACHMENT_BYTES` on the client.

> **Note:** the provisioning SQL for these buckets currently lives in a
> `supabase/` folder outside both repos, so it is not version-controlled and a
> fresh clone will not have it. Worth committing into one of the repos.

## Production

The app builds to a fully static bundle; any static host will serve it.

```bash
pnpm build          # -> dist/velocity/browser
```

Two things a host must get right:

1. **SPA fallback** — rewrite all paths to `/index.html`, or deep links 404.
2. **Environment variables** — set the three `PUBLIC_*` variables in the host's
   settings so the prebuild hook picks them up. `PUBLIC_API_BASE_URL` must be the
   absolute backend origin, since there is no dev proxy in production.

### Vercel

`vercel.json` already declares the build command, output directory and SPA
rewrite:

```json
{
  "buildCommand": "pnpm build",
  "outputDirectory": "dist/velocity/browser",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

So the only manual step is adding the three `PUBLIC_*` variables under **Project
Settings → Environment Variables**.

### Cross-service checklist

Once deployed, the backend must allow this origin: add the frontend URL to
`TRUSTED_ORIGINS` on Velocity.Server, or every API call and the WebSocket
handshake will be rejected by CORS.
