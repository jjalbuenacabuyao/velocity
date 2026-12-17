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
- file attachments on issues and comments
- your account: a profile picture, and deleting it
- notifications, for what happens on the issues you follow
- live updates: other people's changes to issues, comments, files and sprints,
  and new notifications, appear as they happen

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

Abandoned uploads are cleared out once a day by the scheduler, so have cron run
`./app schedule:run` every minute, as the
[scheduling docs](https://laravel.com/go/docs/scheduling) show.

## Attached files

Files are kept on Laravel Go's default storage disk, which is
`storage/app/private/attachments` unless `FILESYSTEM_DISK` says otherwise, so
back it up along with the database. More than one server needs a shared disk,
such as [S3](https://laravel.com/go/docs/filesystem#s3-compatible-disks).

They're only served to people who may see the issue. The browser uploads them
in 1 MB parts over the [tus protocol](https://tus.io), so a dropped connection
doesn't start the file again. A file can be up to 20 MB, with 20 on an issue and
10 on a comment.

Profile pictures are on the same disk, in `avatars`. Anyone signed in may see
them.

## Notifications

Someone who follows an issue is told when another person comments on it, changes
it, or links it to another issue, and the person an issue is given to is told
so. You aren't told about what you did yourself, or about issues you can no
longer see. They are listed per workspace, newest first.

## Live updates

A browser with a workspace open keeps one WebSocket to
`/api/workspaces/{workspace}/ws`, which the session cookie signs in. It only
listens: the server ignores what it sends. Once a change has been saved, the
listeners in `listeners/realtime.go` tell each connected person what they may
see of it, so the rules are the API's. An issue's events go to the workspace's
admins, the team's leads and members, and the reporter who filed it; a draft
sprint goes to its creator alone; a notification goes to its recipient, if they
can still see the issue. The events are `issue:created`, `issue:updated`,
`issue:deleted` (which carries only the IDs, so someone who lost sight of the
issue learns nothing about it), `issue:feed-updated` (for the comments, files
and history under an issue), `notification`, `sprint:upserted` and
`sprint:removed`.

This doesn't use the framework's Reverb broadcasting, which needs a separate
server. The connections are held in this process's memory, so it works with one
server. Several behind one address would need them to share what happens, over
Redis for instance, since a change made through one doesn't reach the browsers
connected to another.

Only a page from the request's own host, or from `APP_URL`, may open the socket.
A proxy in front has to pass WebSocket upgrades, and if it changes the `Host`
header, `APP_URL` has to be the public address. A browser that falls too far
behind is disconnected, and it catches up when it reconnects. Each open tab
holds a connection for as long as it is open, which counts against
`SERVER_MAX_CONNECTIONS` (8192 unless you set it).

Changes that aren't in the events above, such as renaming a team or removing a
member, appear when someone returns to the tab or reloads.

## Deleting an account

It can't be undone, and it takes these with it:

- every workspace the person created and is still an admin of, and every
  workspace nobody else is in
- in all other workspaces, their issues, projects, draft sprints, comments and
  uploads, along with replies to their comments and the files on their issues

Their pages stay, and go to one of the workspace's admins. It's refused while
they're the only admin of a workspace that has other members and wouldn't be
deleted with them.

## Sign-in

The server keeps the session in an HTTP-only cookie and a "remember me" cookie
keeps people signed in. Requests that change data are protected against
cross-site forgery, which Angular's `HttpClient` handles without extra code.
The client has to be on the same origin as the server for this to work.
