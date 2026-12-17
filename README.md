# Velocity

A project management app for teams, in the spirit of Linear. A workspace holds
teams, teams track issues, and issues roll up into projects and sprints. People
see the same data change under them, as it happens.

It is a [Laravel Go](https://laravel.com/go) server and an Angular client in one
repository, built into a single binary that serves both from the same origin.
It began as a Gin server on Supabase and now runs entirely on Laravel Go.

## What it does

- **Accounts and workspaces.** Sign up, sign in, set a profile picture, create
  and switch workspaces, and [invite people](#invitations) to one by email as
  admins or members. You can also delete your account.
- **Teams.** Each workspace has teams with their own members, who are leads,
  members or reporters. Admins and a team's leads can invite people to it.
- **Issues.** List, board, table and Gantt views, with search, filters, grouping
  and saved views, for a team, a project or just the issues given to you. An
  issue has sub-issues, dependencies, comments, a history, file attachments and
  followers.
- **Projects and sprints.** Projects with their issues and progress, and sprints
  with saved views and sprint planning.
- **Pages.** Rich-text pages for the workspace and for each team.
- **Configuration.** Each workspace has its own statuses, sprint statuses,
  priority levels and tags.
- **Notifications.** Followers hear about comments, changes and links on the
  issues they follow.
- **Live updates.** Other people's changes to issues, comments, files and
  sprints, and new notifications, appear without a reload.

### Who sees what

A workspace's **admins** see everything in it. Everyone else sees the issues of
the teams they're in, except that a team's **reporters** only see the issues
they filed themselves. The server checks this on every request, in `policies/`,
and the same rules decide who is told about a change over the WebSocket.

## Built with

| | |
| --- | --- |
| Server | Go 1.27, [Laravel Go](https://laravel.com/go) (`go.laravel.com`), PostgreSQL |
| Client | Angular 22 with signals and standalone components, TanStack Query, [spartan/ui](https://spartan.ng), Tailwind CSS 4 |
| Realtime | One WebSocket per open workspace ([gorilla/websocket](https://github.com/gorilla/websocket)) |
| Mail | Laravel Go's `mail` package: the log locally, [Resend](https://resend.com) in production |
| Uploads | The [tus protocol](https://tus.io), in 1 MB parts |
| Tests | Vitest for the client |

The server only speaks JSON under `/api`: handlers return `web.JSON` and the
Angular app does all of the rendering. Sign-in is a session cookie, which is why
both have to be on one origin. Rich text from the editor is sanitized with
[bluemonday](https://github.com/microcosm-cc/bluemonday) before it is saved.

## Layout

| Path | What it holds |
| --- | --- |
| `bootstrap/` | The application's options: middleware, database, migrations, commands, listeners and services |
| `routes/` | Every route. The JSON API is under `/api`, and the fallback serves the Angular app |
| `handlers/` | Request handlers, one package per resource |
| `models/` | Database models and the rules about who can see what |
| `policies/` | Who may do what |
| `services/` | Application services, including the realtime hub |
| `realtime/`, `events/`, `listeners/` | The hub that holds each browser's WebSocket, what happened, and who is told |
| `commands/`, `jobs/` | Console commands, the schedule and queue jobs |
| `mails/`, `resources/` | Emails, and the views they are rendered from |
| `database/` | Migrations, seeders and factories |
| `storage/` | Uploaded files and framework files at runtime |
| `client/` | The Angular app |
| `public/` | The built Angular app (generated, not committed) |

Conventions for the server are in [AGENTS.md](AGENTS.md), and for the client in
[client/CLAUDE.md](client/CLAUDE.md).

## Setup

You need Go 1.27 or later, Node.js (22.22.3, 24.15 or any later release), pnpm,
PostgreSQL and the [`laravel` CLI](https://laravel.com/go/docs/installation).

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

To check your work:

```sh
go vet ./... && gofmt -l . && go test ./...        # server
cd client && npx ng test --watch=false              # client tests
cd client && npx eslint . && npx ng build           # client lint and build
```

`laravel route:list` shows every route.

## Production

One binary serves both the API and the client, from the same origin:

```sh
npm run build                 # builds the Angular app into public/
go build -o app .
./app migrate
./app
```

Run it from the directory that holds `public/` and `storage/`.

Invitation emails are sent by a queue worker, so run `./app queue:work` under
your process manager next to the server, and `./app queue:restart` after each
deploy so that it picks up the new binary, as the
[deployment guide](https://laravel.com/go/docs/deployment#queue-workers-and-the-scheduler)
shows.

Abandoned uploads are cleared out once a day by the scheduler, so have cron run
`./app schedule:run` every minute, as the
[scheduling docs](https://laravel.com/go/docs/scheduling) show.

## Invitations

An admin invites someone to the workspace from its Members page. An admin or a
team's lead invites someone to a team from the team's Members page, and a
newcomer who is invited to a team joins the workspace as a member too. The
invitee gets an email with a link that works for that address, once, for 7 days.

- Someone with no account follows the link, signs up with the address fixed, and
  is in.
- Someone with an account signs in and accepts.
- Pending invitations are listed on the page they were sent from, where they can
  be resent, which gives them a new link, or cancelled.
- An invitation is only as good as the person who sent it: if they can no longer
  send it when it is used, it doesn't work.

Mail is set with `MAIL_MAILER` and `MAIL_FROM_ADDRESS`. It is `log` by default,
which writes each email to the application log, link included, so that is how to
try it locally. In production, set `MAIL_MAILER=resend` and `RESEND_API_KEY`.
Links start with `APP_URL`, so that has to be the address people use.

The email is queued when the invitation is saved, and a worker sends it,
retrying if the provider fails. If the provider refuses the address for good,
the invitation stays listed as pending and `queue:failed` shows the failed send,
so cancel it or send it again.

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
