# Velocity

A project management app for teams, in the spirit of Linear. A workspace holds
teams, teams track issues, and issues roll up into projects and sprints. People
see the same data change under them, as it happens.

It is a [Laravel Go](https://laravel.com/go) server and an Angular client in one
repository, built into a single binary that serves both from the same origin.
It began as a Gin server on Supabase and now runs entirely on Laravel Go.

## What it does

- **Accounts and workspaces.** Sign up, sign in, reset a forgotten password by
  email, [change your email](#changing-your-email), set a profile picture, create
  and switch workspaces, and [invite people](#invitations) to one by email as
  admins or members. You can also delete your account.
- **Teams.** Each workspace has teams with their own members, who are leads,
  members or reporters. Admins and a team's leads can invite people to it.
- **Issues.** List, board, table, Gantt and calendar views, with search, filters,
  grouping and saved views, for a team, a project or just the issues given to
  you. Tick several in the list, board or table to change them together. An
  issue has sub-issues, dependencies, comments, a history, file
  attachments and followers.
- **Projects.** Projects with their issues, progress, milestones and status
  updates, in a list or on a roadmap across the workspace.
- **Sprints.** Sprints with saved views, sprint planning and a burndown.
- **Reports.** Each team's velocity, completed work and cycle time over the last
  4 to 52 weeks.
- **Scrumsheets.** A day, week or month calendar where each person plans their
  tasks and records what they did, with the issues each task was for. Standups
  and weekly meetings repeat. An issue shows the time people spent on it, added
  up from their tasks.
- **Pages.** Rich-text pages for the workspace and for each team, which everyone
  or only the creator can edit, with a history of versions to restore.
- **Configuration.** Each workspace has its own statuses, sprint statuses,
  priority levels, tags, custom fields on issues and issue templates.
- **Notifications.** Followers hear about comments, changes and links on the
  issues they follow. Type `@` in an issue or a sprint to mention someone. What
  goes unread is emailed, and people are reminded of what is due.
- **Live updates.** Other people's changes to issues, comments, files and
  sprints, and new notifications, appear without a reload.

### Who sees what

A workspace's **admins** see everything in it. Everyone else sees the issues of
the teams they're in, except that a team's **reporters** only see the issues
they filed themselves. The server checks this on every request, in `policies/`,
and the same rules decide who is told about a change live.

A **scrumsheet** can only be changed by its owner. Admins can read everyone's,
and a team's leads and members can read those of the people in their team.
Reporters only see their own.

An issue's **time spent** takes in its sub-issues and has the same total for
everyone who can see the issue, but only names the people whose scrumsheets the
reader may see.

Everyone in a workspace sees its **projects**, with their milestones, updates and
place on the roadmap. Progress on the roadmap is left out for those who can't see
all of a project's issues.

A team's **reports** and its sprints' burndowns count all of its issues, so its
reporters can't open them.

## Built with

| | |
| --- | --- |
| Server | Go 1.27, [Laravel Go](https://laravel.com/go) (`go.laravel.com`), PostgreSQL |
| Client | Angular 22 with signals and standalone components, TanStack Query, [spartan/ui](https://spartan.ng), Angular Material’s timepicker, Tailwind CSS 4 |
| Realtime | The framework's broadcasting over Reverb, with [Laravel Echo](https://github.com/laravel/echo) on the client |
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
| `bootstrap/` | The application's options: middleware, database, migrations, commands and listeners |
| `routes/` | Every route. The JSON API is under `/api`, and the fallback serves the Angular app |
| `handlers/` | Request handlers, one package per resource |
| `models/` | Database models and the rules about who can see what |
| `policies/` | Who may do what |
| `events/`, `listeners/` | What happened, and who is told. `routes/channels.go` says who may listen |
| `commands/`, `jobs/` | Console commands, the schedule and queue jobs |
| `mails/`, `resources/` | Emails, and the views they are rendered from |
| `database/` | Migrations and the schema dump |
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
the Reverb server on port 8080, and `ng serve`, which proxies `/api` and
`/broadcasting` to the server.

Emailed links start with `APP_URL`, so keep it at `http://localhost:4200` while
developing. A link to port 8000 opens the built client, and the browser keeps
that port's settings, such as the theme, apart.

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

Invitation, password reset, email change and notification emails are sent by a
queue worker, so run `./app queue:work` under your process manager next to the
server, and `./app queue:restart` after each deploy so that it picks up the new
binary, as the [deployment guide](https://laravel.com/go/docs/deployment#queue-workers-and-the-scheduler)
shows.

The scheduler clears out abandoned uploads, runs the automations that are due,
and starts notification emails and due date reminders, so have cron run
`./app schedule:run` every minute, as the
[scheduling docs](https://laravel.com/go/docs/scheduling) show.

## Invitations

An admin invites people to the workspace from its Members page. An admin or a
team's lead invites people to a team from the team's Members page, and a
newcomer who is invited to a team joins the workspace as a member too. People
already in the workspace join a team the same way, by accepting. Each invitee
gets an email with a link that works for that address, once, for 7 days.

Several addresses can be invited at once with one role, separated by commas,
spaces or new lines. Those who are already in are skipped and named, and the
rest are still sent. One person can send 20 invitation emails a minute.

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

## Assistant

The sparkle button in the header opens a chat about the workspace, answered by
Gemini. It can only read, and only what the signed-in user may see, and it is
instructed to refuse anything that isn't about the workspace. Issue keys in
its replies link to the issue. To set it
up, make a key in [Google AI Studio](https://aistudio.google.com/apikey), put
it in `.env` and restart the server:

```bash
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

It's behind a [feature flag](features/features.go) and off for everyone until
you turn it on, one person at a time, by the email they sign in with:

```bash
laravel migrate
laravel assistant:enable someone@example.com
laravel assistant:disable someone@example.com
```

Someone who has the app open sees the button after reloading.

Questions, and the issues, comments, projects and teams looked up to answer
them, are sent to Google. On the free tier Google may use them to improve its
products. Each person may ask 10 questions a minute. Conversations aren't
saved.

## Changing your email

You ask for the change on your Account page, with the new address and your
password. The new address gets a link and the current one a notice. Nothing
changes until you open the link, signed in to that account, and confirm. A link
works once, for 60 minutes, and a new request replaces it.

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
so. So is anyone mentioned with `@` in a comment or a description, on an issue or
a sprint, who follows it from then on. You aren't told about what you did
yourself, or about issues you can no longer see. They are listed per workspace,
newest first.

A notification that is still unread after 10 minutes is emailed, together with
whatever else is unread in that workspace by then, so a burst of changes is one
email. Each is emailed once at most, and only if its recipient can still see the
issue or sprint.

From 8:00 in their own time zone, which the browser keeps up to date, people are
reminded of the issues assigned to them that are due that day or the next and
aren't done, cancelled or a duplicate. A reminder is a notification like the
others, so it is emailed if it goes unread. Both can be turned off on the account
page.

The scheduler starts both, and a queue worker sends the emails, so both have to be
running.

## Live updates

Once a change has been saved, the listeners in `listeners/realtime.go` work out
who may see it and broadcast it on the framework's private channels. Each person
listens on one channel per workspace, `workspaces.{workspace}.users.{user}`, and
`routes/channels.go` only lets people listen to their own, in a workspace they
belong to. The server decides who is told, so the rules are the API's: an
issue's events go to the workspace's admins, the team's leads and members, and
the reporter who filed it; a draft sprint goes to its creator alone; a
notification goes to its recipient, if they can still see the issue. The events
are `issue:created`, `issue:updated`, `issue:deleted` (which carries only the
IDs, so someone who lost sight of the issue learns nothing about it),
`issue:feed-updated` (for the comments, files and history under an issue),
`notification`, `sprint:upserted` and `sprint:removed`.

Broadcasts go through the queue, so a queue worker has to be running, and one
that is dispatched inside a transaction waits for it to commit. The Angular app
connects with Laravel Echo, and `POST /broadcasting/auth` signs it in to its
channel with the session cookie.

This project's `dev` script starts Reverb with the rest (`laravel reverb:start`
on its own). Set `BROADCAST_CONNECTION=reverb` and the `REVERB_APP_ID`,
`REVERB_APP_KEY` and `REVERB_APP_SECRET` values (see `.env.example`). The client
reads the same key, and the host and port Reverb listens on, from
`client/src/environments`: `environment.ts` is what a production build uses, so
set it to the public address of your Reverb server. Reverb is the framework's
development server; for production the framework points to a managed Reverb on
Laravel Cloud.

Changes that aren't in the events above, such as renaming a team or removing a
member, appear when someone returns to the tab or reloads.

## Trash

Deleting an issue, project, sprint or page moves its rows, and all that hang off
them, into `trashed_items`. Whoever could delete it can restore it for 30 days.
After that the scheduled `trash:empty` command deletes it and its files for good,
so the scheduler has to be running. Everything else is deleted right away.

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
