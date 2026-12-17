# Velocity

A project management app: a [Laravel Go](https://laravel.com/go) server with an
Angular client, in one repository.

The app is being moved over from a Gin server and Supabase. So far these work:

- sign-up, sign-in and sign-out
- workspaces: create, switch and delete
- workspace members and their roles
- teams, their members and team roles
- each workspace's statuses, sprint statuses, priority levels and tags
- issues: list, board, table and Gantt views with search, filters, grouping and
  saved views
- on an issue: sub-issues, dependencies, comments, history and subscriptions
- projects, with their issues and progress
- sprints, with saved views and sprint planning
- pages, for the workspace and for each team

Notifications, account changes, file uploads and realtime updates are still to
be ported, and the server has no endpoints for them yet. On the issue screens,
attaching a file fails and other people's changes appear only after a reload.

## Layout

| Path | What it holds |
| --- | --- |
| `bootstrap/`, `routes/`, `handlers/`, `models/`, `policies/`, `database/` | The Laravel Go server |
| `client/` | The Angular app |
| `public/` | The built Angular app (generated, not committed) |

## Setup

You need Go 1.27 or later, Node.js 24, pnpm, PostgreSQL and the
[`laravel` CLI](https://laravel.com/go/docs/installation).

```sh
cp .env.example .env          # then set DATABASE_URL
createdb velocity
laravel key:generate
npm install
(cd client && pnpm install)
laravel migrate
```

## Development

```sh
laravel dev
```

Open <http://localhost:4200>. This runs the server on port 8000, a queue worker,
and `ng serve`, which proxies `/api` to the server.

## Production

One binary serves both the API and the client, from the same origin:

```sh
npm run build                 # builds the Angular app into public/
go build -o app .
./app migrate
./app
```

Run it from the directory that holds `public/` and `storage/`.

## Sign-in

The server keeps the session in an HTTP-only cookie and a "remember me" cookie
keeps people signed in. Requests that change data are protected against
cross-site forgery, which Angular's `HttpClient` handles without extra code.
The client has to be on the same origin as the server for this to work.
