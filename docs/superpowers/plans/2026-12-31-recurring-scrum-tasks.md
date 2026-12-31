# Recurring Scrum Tasks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A scrumsheet task can repeat on chosen weekdays, set up once, with each day still changeable on its own.

**Architecture:** A `scrum_series` row holds the rule. `scrumsheets.Show` works out its days for the period asked for and adds them to the saved tasks. Changing one day saves it as an ordinary `scrum_tasks` row and puts its date in `scrum_series_skips`; changing "this and later ones" ends the rule and starts another.

**Tech Stack:** Laravel for Go 0.4.0, PostgreSQL, Angular 22 signals and signal forms, TanStack Query, spartan/ui, FullCalendar 7.2, Luxon.

**Spec:** `docs/superpowers/specs/2026-12-31-recurring-scrum-tasks-design.md`

## Global Constraints

- No new automated tests (AGENTS.md). Each task is checked with a throwaway script against an isolated server and database, never the dev database.
- No commits unless asked. Work on `main`.
- Only the owner may change a series; to everyone else, admins included, it is a 404.
- Weekdays are ISO numbers, 1 (Monday) to 7. `weeks` is 1 to 12. Dates in JSON are `YYYY-MM-DD`.
- `starts_on` is always a day the rule takes in; the server refuses anything else with a 400.
- Tasks that don't repeat behave exactly as before.
- Sparse comments, only where something needs explaining.

## Review Focus

- A day saved while still in the future must tick itself Done later: Task 2.
- 9:00 stays 9:00 across a clock change, and an all-day repeat keeps its date in every zone: Task 1.
- Moving a weekly meeting to another weekday must not bring back a deleted day or show a changed day twice: Task 2.
- Two tabs saving the same day must end up with one task: Task 2.
- Cancelling the question after a drag puts the task back: Task 5.

---

### Task 1: The rule and its days

**Files:**
- Create: `database/migrations/2026_12_31_000002_create_scrum_series_tables.go`, `models/scrum_series.go`
- Modify: `database/migrations/migrations.go`, `models/scrum_task.go`, `models/workspace.go`, `models/account.go` (comment), `handlers/scrumsheets/scrumsheets.go`

**Interfaces, produces:**
- Tables as in the spec. `scrum_tasks.series_id` is null on delete, and indexed with `occurs_on`.
- `ScrumSeries{ID, WorkspaceID, UserID, Title, Description, Color, IsFree, IsAllDay, StartsOn, StartMinute, Minutes, TimeZone, Weekdays db.JSON[[]int], Weeks, EndsOn *time.Time, Issues}`
- `(s ScrumSeries) OccursOn(date time.Time) bool`, `(s ScrumSeries) Day(date time.Time) ScrumTask` (its ID is zero), `ScrumSeriesDays(ctx, workspace, ownerID, from, to) ([]ScrumTask, error)`
- `ScrumTask` gains `SeriesID *uuid.UUID`, `OccursOn *time.Time`, and `IsDone` becomes `*bool`.
- `ScrumTaskDetails` answers with `id` (`{series}:{date}` for a day that isn't saved), `isDone` (worked out when null) and `series: {id, occursOn, weekdays, weeks, endsOn} | null`.

- [x] Write the migration and models. `time/tzdata` is embedded.
- [x] `Show` merges both kinds, sorted by start, and answers 400 for a period over 100 days.
- [x] Check through the API once Task 2 can create a series.

### Task 2: Changing a series

**Files:**
- Create: `handlers/scrumseries/scrumseries.go`
- Modify: `handlers/scrumtasks/scrumtasks.go` (share its form, time check, issue linking and answer), `handlers/access/access.go`, `routes/web.go`

**Interfaces, produces:**
- `access.ScrumSeries(r) (models.Workspace, models.ScrumSeries, error)`
- `POST scrum-series`: a task's fields without `isDone`, plus `timeZone`, `weekdays`, `weeks`, `endsOn`, and an optional `taskId` that becomes the first day. Answers 201 with the first day.
- `PATCH scrum-series/{series}/days/{date}`: any of a task's fields, plus `stopsRepeating`. `DELETE` removes the day.
- `PATCH scrum-series/{series}/from/{date}`: any of the `POST` fields but `taskId`, plus `isDone`, which is for that day alone. `DELETE` removes that day and later ones, changed ones too.

- [x] Every change runs in a transaction that starts with `workspace.Lock`.
- [x] A day's `is_done` is stored as null when it is false and the day isn't over.
- [x] A new time on "from" with a new date and no `weekdays` moves a single weekday, with its later skips and saved days, and is a 400 for several weekdays.
- [x] Run the API script. Expected: every line under Review Focus for Tasks 1 and 2, plus 404 for an admin, a wrong date and a deleted day, and 400 for a first date outside the weekdays, an unknown time zone and a last date before the first.

### Task 3: Client data

**Files:** under `client/src/app/`
- Modify: `_shared/types/scrum-task.ts`, `_core/api/scrumsheet-repo.ts`, `_core/mutations/scrum-task-mutation.ts`
- Create: `scrumsheet/task-repeat.ts`

**Interfaces, produces:**
- `ScrumRepeat = { weekdays: number[]; weeks: number; endsOn: string | null }`, `ScrumTask.series: (ScrumRepeat & { id: string; occursOn: string }) | null`, `ChangeScope = 'one' | 'later'`
- `ScrumTaskMutation.createSeries`, and `update` and `delete` taking `{ task, req, scope }` and `{ task, scope }`
- `task-repeat.ts`: `weekdayOf(day)`, `firstDay(repeat, day)`, `sameRepeat(a, b)`, `describeRepeat(repeat)`, `EVERY_WEEKDAY`

- [x] Changing one day shows at once. Changing later ones shows this day at once and refetches the rest.

### Task 4: Repeats in the form

**Files:** under `client/src/app/scrumsheet/`
- Create: `repeat-selection/repeat-selection.{ts,html}`, a form control for `ScrumRepeat | null` with an input `day`
- Modify: `scrum-task-dialog/*`, `scrum-task-details/*`

- [x] "Repeats" offers the four choices in the spec. Custom shows weekday buttons and a number of weeks. "Ends" is a date field that reads "Never" when empty.
- [x] A weekly task's weekday follows the date. Otherwise the date moves to the first day the task repeats on.
- [x] "Done" is hidden while adding a repeating task.
- [x] The details of someone else's task say how it repeats.

### Task 5: This one, or later ones too

**Files:** under `client/src/app/scrumsheet/`
- Create: `change-scope-dialog/change-scope-dialog.{ts,html}` with `ask(): Promise<ChangeScope | null>`
- Modify: `scrum-task-dialog/*`, `delete-scrum-task-alert-dialog/*`, `scrum-calendar/scrum-calendar.ts` (`moved` carries `revert`), `scrumsheet.ts`, `scrumsheet.html`

- [x] Saving sends only what changed. Only Done, or a new date for a task on several weekdays: this one, no question. A changed repeat: later ones, no question. "Doesn't repeat": `stopsRepeating`.
- [x] Dragging follows the same rules, and cancelling puts the task back.
- [x] Deleting offers both, and says that later ones you changed go too.

### Task 6: Docs and full check

**Files:** `client/src/app/docs/docs.html`, `README.md`, `AGENTS.md`

- [x] Browser script: add, edit, drag, cancel, delete, phone width, dark mode, and a colleague's view.
- [x] `gofmt -l`, `go vet ./...`, `go test ./...`, ESLint, Prettier, `npx ng test --watch=false`, `npx playwright test`.
- [x] Migrate the dev database, build into `public/`, and check :8000 and :4200.
