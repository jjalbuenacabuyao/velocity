# Velocity

A Laravel for Go server with an Angular client in `client/`. There is no Inertia,
React or Vite here: handlers return JSON (`web.JSON`, `web.NoContent`), and you
can ignore the Inertia parts of the framework skills. See `client/CLAUDE.md` for
the client's conventions.

## Project Layout

- `bootstrap/app.go` — Application options, middleware, database drivers, migrations, commands, schedule, listeners, and jobs.
- `routes/web.go` — Every route. The JSON API lives here under `/api`, not in an `api.go`, because only web routes get the session and CSRF protection that cookie sign-in needs. The fallback serves the built Angular app.
- `handlers/` — Request handler packages organized by resource.
- `models/` — Database models (and `CurrentUser`).
- `policies/` — Who may do what. `handlers/access` finds the workspace, team, issue, project or page in a route and checks who may see it.
- `events/`, `listeners/` — What happened, and who is told. `listeners/realtime.go` turns issue, sprint, comment, file and notification events into broadcasts (`events.Broadcast`) on each viewer's private channel, `workspaces.{workspace}.users.{user}`, which `routes/channels.go` authorizes.
- `database/` — Migrations and the schema dump.

## Commands

- Run everything: `laravel dev` (server on :8000, queue worker, Reverb on :8080, `ng serve` on :4200)
- Server checks: `go vet ./...`, `gofmt -w .`, `go test ./...`
- Client checks, in `client/`: `npx ng test --watch=false`, `npx eslint .`, `npx ng build`
- App commands: `laravel <command>` (for example `laravel route:list`, `laravel migrate`)

## Conventions

- Check the installed framework docs first. Never guess Laravel for Go APIs from Laravel PHP or other Go frameworks—use the `writing-laravel-go-apps` skill to locate and read the Markdown docs for the installed `go.laravel.com` version.
- Keys are UUIDs (`uuid.UUID`), and JSON fields are camelCase to match the Angular types.
- Keep handlers lean and resource-oriented (`Index`, `Show`, `Store`, `Update`, `Destroy`).
- Authentication is not authorization: check permissions explicitly on protected actions.
- Inside a workspace route, call `access.Workspace` (or `access.Team` under `teams/{team}`) before anything else in the handler, then look records up through the workspace's or team's relationships so one can't reach another's.
- A change that depends on who is in a workspace or its teams, or what role they have, takes `workspace.Lock` inside its transaction.
- Under `issues/{issue}`, call `access.Issue` first, with `policies.ViewIssue`, `EditIssue` or `LinkIssue`. A response that lists issues only includes what the user may see: narrow the query with `workspace.VisibilityFor(...).Scope`.
- Under `projects/{project}`, call `access.Project` first. Changing the project also needs `policies.ManageProject`.
- Under `pages/{page}`, call `access.Page` first. These routes are the workspace's, also for a team's page, so the page's policy is what keeps others out. Changing what it says, and its history, take `policies.EditPage`, which keeps admins out of a page that only its creator may edit. Deleting it and choosing who may edit it (`editable_by`) take `policies.ManagePage`.
- Whatever changes a page's title or content goes through `page.Create`, `Edit` or `Restore`, which keep the history (`page_versions`): the latest version is always what the page says now. A person's saves within 10 minutes go into one version, unless one removes most of the text. Changing who may edit a page isn't an edit, and leaves `updated_at` alone.
- Look sprints up through `models.VisibleSprints`: someone else's draft is theirs alone. Under `sprints/{sprint}`, call `access.Sprint` first.
- Comments, files, history, followers and notifications belong to an issue or a sprint (`models.Thread`). Routes both have are declared once (`threadRoutes`) and their handlers start with `access.Thread`, or `access.EditableThread` to change the thread itself.
- A scrum task is its owner's alone to change, admins included: `access.ScrumTask` only finds the user's own. Reading a sheet takes `access.Scrumsheet`, whose rule is `Workspace.ScrumsheetOwners`. Always answer with `DescribeScrumTasks` (or `Describe`), which leaves out the linked issues the viewer may not see. There are no events for scrum tasks, so other browsers show a change only when they refetch.
- A repeating scrum task is a `models.ScrumSeries`, whose days are worked out when a sheet is read (`Workspace.ScrumSeriesDays`), so most of them have no row. Under `scrum-series/{series}`, call `access.ScrumSeries` first, then find the day with `lockDay`. Changing one day saves it as a `ScrumTask` and adds its date to `scrum_series_skips`, and so does deleting one: a date without a skip shows twice, or comes back. Changing later ones ends the series and starts another. `ScrumTask.IsDone` is null for a day that ticks itself once it is over; read it through `DescribeScrumTasks`.
- An issue's time spent (`Workspace.TimeSpentOn`) is added up from scrum tasks when it is read, never stored. A new way for a task to be done, to repeat or to be linked to issues has to count there too. The total takes in all sub-issues and is the same for everyone who sees the issue, but only name people that `Workspace.ScrumsheetOwners` lets the user see.
- Reports (`models/report.go`) are worked out from `issue_states`, a row for each time an issue's status type, story points or sprint changed, and from the sprint's `started_at` and `finished_at`. The history only has sentences, so it can't stand in for them. Whatever changes one of those three on an issue calls `issue.Track` in the same transaction, and whatever moves a sprint to another stage calls `sprint.Reached`. Finishing a sprint takes its time before the unfinished issues move on. Reports count the team's top-level issues without narrowing them, so they need `policies.ViewReports`, which reporters don't have.
- A sprint's history records its own changes and the issues that join or leave it. Whatever changes which sprint an issue is in calls `models.MovedSprint`, deleting the issue included.
- A milestone belongs to a project, so whatever changes an issue's project clears its `milestone_id` unless the same change names one of the new project's. Deleting a milestone goes through `TakeFromIssues`, which records it on each issue.
- Changing what hangs off a project (its milestones, its updates) starts with `access.ManagedProject`. A project update is only its author's to edit (`policies.EditProjectUpdate`). Whatever answers with projects fills in their health with `models.WithLatestUpdates`.
- The roadmap (`Workspace.Roadmap`) is for everyone in the workspace: it leaves a project's `team` and `progress` null for those who may not see the team or all of its issues.
- Custom fields and issue templates are the workspace's, and admins manage them. An issue's values are text, one row per field, and `issue.SetCustomFields` is the only way to save them: it checks the value against the field's type and returns the history. A field's type never changes. The `customField` filter takes `{field}:{option}`, `{field}:true` and `{field}:none`.
- An issue's project and sprint belong to the issue's team. Whatever moves an issue or a project to another team has to clear them.
- Creating, changing and deleting issues, projects and sprints takes `workspace.Lock` too, as does deleting a status, a sprint status or a team, since those point at each other.
- Pass HTML from the editor through `models.SanitizeRichText` before saving it. For a description that a plain input also writes, use `models.SanitizeDescription`.
- Deleting an issue, project, sprint or page calls its `Trash` first, in the same transaction and before anything else changes. That copies its row and all that the foreign keys would delete or set to null into `trashed_items` (`models/snapshot.go`), and `TrashedItem.Restore` puts them back. So no query has to leave deleted rows out, and a new table needs nothing as long as its foreign keys say what happens on delete. Who may see and restore an item is `Workspace.TrashOf`, which must say what the policies for deleting it say. Files stay on disk while their item is in the trash: whatever deletes trashed items collects them with `models.TrashedFiles`.
- An issue's `duplicate_of_id` is set through `issues/{issue}/dependencies`, which also gives it a Duplicate status. `issues.Apply` clears it when the status becomes another kind. Originals must never form a circle: check with `issue.IsOriginalOf` before setting one.
- All other deletes are permanent. The ORM has no soft deletes; tables that belong to a workspace or a team use `CascadeOnDelete`.
- Files arrive through `issues/{issue}/uploads` or `sprints/{sprint}/uploads` (the tus protocol) and are then claimed by ID with `models.ClaimUploads`. The database only removes attachment rows, so whatever deletes issues, sprints or comments collects their attachments inside the transaction and calls `models.DeleteAttachmentFiles` after it.
- Serve an attachment only through `handlers/attachments`, which checks access. Only the image types it lists may be shown inline.
- A personal automation (`personal`) is its `actor_id`'s alone, admins included: list automations with the `models.AutomationsFor` scope, and under `automations/{automation}` call `access.Automation` with `policies.ViewAutomation` or `ManageAutomation`. Find the ones that a change sets off with `models.WaitingAutomations`, which leaves out a personal one unless its owner made the change or has the issue. Its name never goes in what others read (`automated`). Whatever takes a team from someone calls `workspace.StopAutomationsOf`.
- A new table that records who made something (a `created_by_id` or an `actor_id`) must be handled in `models.DeleteAccount`: otherwise a deleted user's rows stay behind with no author.
- Whatever records a change to an issue, or a comment on it, tells its followers with `issue.NotifyFollowers` (and a new assignee with `NotifyAssignee`) inside the same transaction, so a change that rolls back tells nobody. A user's notifications are listed only for the issues and sprints they may still see.
- A notification still unread after 10 minutes is emailed (`models.Inbox`), once: `emailed_at` is set on everything an email took or left out, so turning emails on brings up nothing old. What a user may be told of is `Workspace.NotificationsFor`, for the bell and the emails alike. All notifications are saved by `deliver`, so a new kind needs nothing more to be emailed. A due date reminder (`models.RemindOfDueDates`) is a notification without an actor, made once a day per user (`reminded_on`) from 8:00 in `users.time_zone`, which the shell keeps up to date.
- `User` is listed to other members, so what only its owner may see is `json:"-"` there and goes in `models.Account`. Whatever answers with the signed-in user answers with `user.Account()`.
- A mention is `<bdi class="mention" data-mention="{user}">` in the saved HTML. Whatever saves a comment, or an issue's or sprint's description, asks `models.NewlyMentioned` with the text before and after, names those people in the change's `Told` so that `NotifyFollowers` skips them, and then calls `models.NotifyMentioned`. A draft sprint's mentions wait for `sprint.PublishMentions`.
- Whatever changes an issue, a sprint, or the comments or files of either, dispatches the matching `events` value with `event.Dispatch` inside the same transaction, so listeners tell the browsers only once it commits and a rollback tells nobody. Broadcasts go through the queue, so they need the worker and Reverb running. A new kind of change to an issue needs an event too, or the browsers show it only after a reload. Where the client's mutation refetches everything the event would tell it, dispatch with `broadcast.ToOthers(ctx)` so the tab that made the change doesn't fetch it all twice; where it doesn't, leave the sender in. Who may be told comes from `models.IssueViewers` and `models.TeamViewers`, which must say what `policies.ViewIssue`, `ViewTeam` and `Visibility.Scope` say.
- A listener that tells browsers never returns an error: the change is saved by then. It reports it (`told`) and carries on. Events carry the workspace ID, which names the channels and finds the members to choose viewers from.
- Don't add tests unless asked.
