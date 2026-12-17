# Invitations by Email Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let admins and team leads invite people by email, with a single-use link that signs a new person up and puts them in the workspace or team.

**Architecture:** A new `invitations` table holds one pending row per address and scope, keyed by a SHA-256 hash of a random token. The email links to a public Angular page `/invitations/<token>`; a public preview endpoint and an authenticated accept endpoint do the work, and sign-up can accept in the same transaction. Mail is queued inside the transaction that writes the row.

**Tech Stack:** Laravel Go v0.3.0 (`go.laravel.com`), PostgreSQL, Angular 22 with TanStack Query and spartan/ui.

**Spec:** [docs/superpowers/specs/2026-12-17-invitations-design.md](../specs/2026-12-17-invitations-design.md)

## Global Constraints

- **No tests, no commits.** AGENTS.md says "Don't add tests unless asked", and commits only happen when the user asks. Every task is verified by building, running the app, and checking the result. Delete the specs of any component you delete; add none.
- Read the installed framework docs (`/home/joel/go/pkg/mod/go.laravel.com@v0.3.0/docs`: `mail.md`, `views.md`, `queues.md`, `routing.md`, `schema.md`, `middleware.md`) before using an API. Don't guess from Laravel PHP.
- An invitation lasts **7 days** (`7 * 24 * time.Hour`) from when it is sent or resent.
- The token is **32 random bytes** from `crypto/rand`, base64url (`base64.RawURLEncoding`). Only its **SHA-256** (hex) is stored. Resending makes a new token.
- Emails are stored **lowercase** and compared case-insensitively.
- Workspace invitation roles: `admin`, `member`. Team invitation roles: `lead`, `member`, `reporter`. A team invitation makes a newcomer a workspace `member`.
- In every workspace or team handler, the access check is the first code: `access.Workspace(r, policies.ManageWorkspace)` or `access.Team(r, policies.ManageTeam)`.
- Anything that depends on who is in a workspace runs in `db.Transaction` and calls `workspace.Lock(ctx)` first.
- Mail goes through `mail.To(mail.Addr(email)).Queue(ctx, ...)` with the transaction's `ctx`, so a rollback sends nothing.
- JSON is camelCase; keys are `uuid.UUID`.
- Client: follow `client/CLAUDE.md` (repo/query/mutation triplet, `vel-` selectors, `@Service()`, signals, no deep relative imports). Spartan elements drop static classes when `[class.x]` toggles; use `data-state` variants. Use the `angular-developer` and `spartan` skills for client work.
- Verification uses throwaway accounts at `@example.test`. Task 9 deletes them.

## Review Focus

Failure modes the spec implies; each is checked in the task named.

1. An address typed in mixed case (`Maria@Example.COM`) must match the same person signing up or in as `maria@example.com` (Tasks 2, 4).
2. Opening the link twice, or double-clicking Accept, must give a clear "no longer valid" page the second time, and no duplicate membership (Task 4).
3. The team is deleted, or the sender is demoted or removed, while the invitation is pending: the link says it is no longer valid and grants nothing (Task 4).
4. A person with an account opens the sign-up form for the link, or a new person opens the sign-in form: they are told to use the other one, not shown a raw error (Task 6).
5. The mail provider rejects the address for good after the request has succeeded: the row stays and is shown as pending, so it can be resent or cancelled, and `laravel queue:failed` lists the failure. The request can't roll back what happens later. State this in the README (Task 9).

## File Structure

| File | Responsibility |
| --- | --- |
| `database/migrations/2026_12_17_000004_create_invitations_table.go` | The table and its two partial unique indexes |
| `models/invitation.go` | `Invitation`, token helpers, `Invite`, `Accept`, preview |
| `mails/invitation.go`, `resources/views/mails/invitation.html`, `resources/resources.go` | The email |
| `handlers/workspaceinvitations/`, `handlers/teaminvitations/` | Send, list, resend, cancel, per scope |
| `handlers/invitations/` | Public preview and authenticated accept |
| `handlers/registrations/registrations.go` | Sign-up that accepts |
| `client/src/app/invitations/` | The public invitation page |
| `client/src/app/_core/{api,queries,mutations}/invitation-*.ts`, `_shared/types/invitation.ts` | Client data layer |

---

### Task 1: Table, model, mail

**Files:**
- Create: `database/migrations/2026_12_17_000004_create_invitations_table.go`, `models/invitation.go`, `mails/invitation.go`, `resources/resources.go`, `resources/views/mails/invitation.html`
- Modify: `database/migrations/migrations.go`, `bootstrap/app.go` (add the `Views` option), `models/account.go` (doc comment of `DeleteAccount`: "...and the invitations they sent")

**Interfaces:**
- Produces, in `models`:
  - `type Invitation struct { ID uuid.UUID "id"; WorkspaceID uuid.UUID "workspaceId"; TeamID *uuid.UUID "teamId"; Email string "email"; Role string "role"; TokenHash string "-"; InvitedByID uuid.UUID "invitedById"; ExpiresAt time.Time "expiresAt"; CreatedAt, UpdatedAt time.Time }` (JSON tags in quotes)
  - `const InvitationLifetime = 7 * 24 * time.Hour`
  - `func NewInvitationToken() (token, hash string, err error)`
  - `func HashInvitationToken(token string) string`
  - `func (i Invitation) Expired() bool`
  - `func FindInvitation(ctx context.Context, token string) (Invitation, error)`: `db.IsNotFound` for an unknown token
  - `func (w *Workspace) Invite(ctx context.Context, inviter *User, team *Team, email, role string) (Invitation, error)`: with the workspace locked, lowercases the email, resends the existing row for (workspace, team, email) with a new token, expiry and `invited_by_id`, or creates one; queues the mail; returns the row
  - `func (i Invitation) Resend(ctx context.Context, inviter *User) (Invitation, error)`: same new-token-and-mail step for a row already loaded
- Produces, in `mails`: `type Invitation struct { Email, Token, InviterName, WorkspaceName, TeamName, Role string; ExpiresAt time.Time }` with `Build() mail.Message`. It uses plain strings so `models` can import `mails` without a cycle.

- [ ] **Step 1:** Write the migration. Table `invitations` per the spec's data table: `workspace_id` cascade, `team_id` nullable referencing `teams` cascade, `invited_by_id` referencing `users` cascade, `token_hash` unique. Then two `db.Exec` partial unique indexes: `(workspace_id, email) where team_id is null` and `(team_id, email) where team_id is not null`. Register it in `migrations.go`.
- [ ] **Step 2:** Run `laravel migrate`. Expected: the migration runs. Then `psql "$DATABASE_URL" -c '\d invitations'` shows both indexes and the three foreign keys.
- [ ] **Step 3:** Implement `models/invitation.go` per the Interfaces. `Invite` and `Resend` queue `mails.Invitation` with the plaintext token.
- [ ] **Step 4:** Add the mail. `Build` returns Subject `"{InviterName} invited you to join {WorkspaceName}"`, or `"... to join the {TeamName} team in {WorkspaceName}"` for a team, with `View: "mails.invitation"` and `Data: m`. The view uses `mail::layout` and `mail::button`; the button URL is `{{url (printf "/invitations/%s" .Token)}}`. The body says who invited them, to what, the role, when it expires (`ExpiresAt`), and that they can ignore it otherwise. Add `resources/resources.go` embedding `views` and pass it as the `Views` option, as `views.md` shows.
- [ ] **Step 5:** Run `go build ./... && go vet ./... && gofmt -l .`. Expected: no output from any of them.

### Task 2: Workspace invitations API

**Files:**
- Create: `handlers/workspaceinvitations/workspaceinvitations.go`
- Modify: `routes/web.go` (`workspaceRoutes`)

**Interfaces:**
- Consumes: `Workspace.Invite`, `Invitation.Resend`, `models.Invitation` (Task 1)
- Produces: routes under `/api/workspaces/{workspace}`:
  - `GET /invitations` → `[]models.Invitation` with `team_id` null, oldest first
  - `POST /invitations` `{email, role}` → 201 `models.Invitation`
  - `POST /invitations/{invitation}/resend` → 200 `models.Invitation`
  - `DELETE /invitations/{invitation}` → 204

- [ ] **Step 1:** Implement `Index`, `Store`, `Resend`, `Destroy`. Policy `ManageWorkspace`. The form is `StoreInvitation{Email string "email" transform:"lowercase"; Role models.WorkspaceRole "role"}`, rules `Required, Email, Max(255)` and `Required, In(admin, member)`. `Store` runs in a transaction with `workspace.Lock`; if the email belongs to a user already in the workspace, return 409 `"User is already a member"`; otherwise call `workspace.Invite(ctx, user, nil, email, string(role))`. `Resend` and `Destroy` find the row through the workspace with `team_id is null`; an unknown or other-scope ID is 404. Throttle `Store` and `Resend` with `middleware.ThrottlePerMinute(20).WithBucket("invitations")`.
- [ ] **Step 2:** Register the routes in `workspaceRoutes`, using the `route.Resource` style around it plus the resend route.
- [ ] **Step 3:** Run `go build ./... && go vet ./...`. Then start `laravel dev` in the background and, with a cookie jar and the `X-XSRF-TOKEN` header, register `admin@example.test`, create a workspace, and `POST /invitations` for `Maria@Example.COM` as `member`. Expected: 201; the `invitations` row has `email = 'maria@example.com'`, a 64-character `token_hash`, and `expires_at` about 7 days ahead; the server log shows the email with a `/invitations/<token>` link.
- [ ] **Step 4:** Check the edges. Posting the same address again returns 201 with the same `id` and a different link in the log (a resend, still one row). Posting `admin@example.test` returns 409. A second account that is only a `member` gets 403 on every route. `DELETE` removes the row.

### Task 3: Team invitations API

**Files:**
- Create: `handlers/teaminvitations/teaminvitations.go`
- Modify: `routes/web.go` (`teamRoutes`)

**Interfaces:**
- Consumes: Task 1 (`Invite`, `Resend`)
- Produces: the same four routes under `/api/workspaces/{workspace}/teams/{team}` returning `models.Invitation` with `team_id` set; roles `lead`, `member`, `reporter`

- [ ] **Step 1:** Implement as Task 2, with `access.Team(r, policies.ManageTeam)` first. In `Store`, after `workspace.Lock`: if the email belongs to someone already in the team, 409 `"User is already a team member"`; if it belongs to someone in the workspace but not the team, 400 `"Add workspace members to the team from the list"`. `Index`, `Resend` and `Destroy` find rows through `team_id = team.ID`.
- [ ] **Step 2:** Register the routes in `teamRoutes` (its names are prefixed `teams.`).
- [ ] **Step 3:** Run `go build ./... && go vet ./...`. Then, with the Task 2 accounts, create a team, make a second account its lead, and invite `new@example.test` as `reporter` as that lead. Expected: 201 and a link in the log. The lead gets 403 on another team's `invitations`. A plain team member gets 403.

### Task 4: Preview, accept, sign-up that accepts

**Files:**
- Create: `handlers/invitations/invitations.go`
- Modify: `models/invitation.go`, `handlers/registrations/registrations.go`, `routes/web.go`

**Interfaces:**
- Consumes: Task 1
- Produces, in `models`:
  - `type InvitationPreview struct` JSON `{status, workspaceId, workspaceName, teamId, teamName, inviterName, role, email, hasAccount, signedIn}`; `status` is `"pending"`, `"expired"` or `"void"`
  - `func (i Invitation) Preview(ctx context.Context, viewer *User) (InvitationPreview, error)`: `void` when the sender may no longer send it (a workspace invitation: still an admin; a team one: still an admin or the team's lead)
  - `func (i Invitation) Accept(ctx context.Context, user *User) error`: in the caller's transaction, locks the workspace, re-loads the row (gone: 404 `"This invitation is no longer valid"`), then 410 for expired or void, 403 `"This invitation was sent to a different email address"` for an email mismatch, otherwise grants membership as the spec's accept steps say and deletes the row
- Produces routes: `GET /api/invitations/{token}` (public, throttled per IP); `POST /api/invitations/{token}/accept` (authenticated, throttled) → `{workspaceId, teamId}`; `POST /api/register` takes an optional `invitation`

- [ ] **Step 1:** Implement `Preview` and `Accept` in `models/invitation.go`. Membership: workspace invitation attaches the role, or, when already a member, only raises `member` to `admin`; team invitation attaches `member` to the workspace if absent, then the team role unless already in it. Then the row is deleted.
- [ ] **Step 2:** Implement `invitations.Show` and `invitations.Accept`. `Show` reads the viewer with `r.User[models.User]()` (nil for a guest) and 404s an unknown token. Register `Show` on `api` outside the `Authenticate` group and `Accept` inside it, in `Web`.
- [ ] **Step 3:** Add `Invitation string "invitation"` to `registrations.Registration`. When set, in one transaction: find the invitation, force `Email` to its email (a different submitted email is a 422 on `email`), create the user, `Accept`, then log in. If the email already has an account the existing `model.Unique` rule's error stands.
- [ ] **Step 4:** Run `go build ./... && go vet ./... && gofmt -l .`. Then with the Task 2 and 3 invitations: `GET /api/invitations/<token>` as a guest returns `status: pending`, `hasAccount: false`, `signedIn: false`. Register through `POST /api/register` with `{invitation, firstName, lastName, password, password_confirmation}` and any `email`. Expected: 204, and the user is in `workspace_user` as `member` (and in `team_user` for a team invitation), and the invitation row is gone.
- [ ] **Step 5:** Check Review Focus 1–3. Sign up with the mixed-case address's lowercase form and accept as a signed-in existing user: works. `POST accept` a second time: 404. Accept as a user with a different email: 403, no membership. Delete the team, or demote the sender, then `GET` the link: `void` (or 404 for a deleted team) and `accept` grants nothing. Set `expires_at` to the past in `psql`: `expired`, accept 410.

### Task 5: Client data layer and the invitation page

**Files:**
- Create: `client/src/app/_shared/types/invitation.ts`, `client/src/app/_core/api/invitation-repo.ts`, `client/src/app/_core/queries/invitation-query.ts`, `client/src/app/_core/mutations/invitation-mutation.ts`, `client/src/app/invitations/invitation.{ts,html,css}`
- Modify: the `index.ts` barrels of `_shared/types`, `_core/queries`, `_core/mutations`; `client/src/app/app.routes.ts`

**Interfaces:**
- Produces types: `Invitation` (extends `Base`: `email`, `role`, `teamId: string | null`, `expiresAt`, `invitedById`) and `InvitationPreview` (the Task 4 JSON)
- Produces `InvitationRepo` methods: `preview(token)`, `accept(token)` → `{workspaceId, teamId}`, `list(workspaceId, teamId?)`, `send(workspaceId, teamId | undefined, {email, role})`, `resend(workspaceId, teamId | undefined, id)`, `cancel(workspaceId, teamId | undefined, id)`
- Produces `InvitationQuery` (`keys`, `preview(token)`, `list(workspaceId, teamId?)`) and `InvitationMutation` (`send`, `resend`, `cancel`, `accept`) with cache invalidation of `list` and, after accept, of the current user's workspaces

- [ ] **Step 1:** Add the types, repo, query and mutation, mirroring `issue-repo`/`issue-query`/`issue-mutation`.
- [ ] **Step 2:** Add the route `invitations/:token` in `app.routes.ts`, lazy, with no guard, title "Invitation". Build `invitation.ts/html` per the spec's client section. A signed-in visitor whose email matches (from `CurrentUserQuery`) sees "Accept"; on success navigate to `/workspaces/<workspaceId>` (`/teams/<teamId>` when set). Signed in as someone else: say so with a sign-out button. Signed out: "Create account" → `/signup?invitation=<token>` when `hasAccount` is false, otherwise "Sign in" → `/login?invitation=<token>`. `expired` and `void` say so and tell the person to ask for a new invitation; a 404 says the link isn't valid.
- [ ] **Step 3:** Run `cd client && npx eslint . && npx ng build`. Expected: no errors. Then open the link from Task 2 in a browser (Playwright). Expected: the page shows the workspace, role and the right button.

### Task 6: Sign-up and sign-in carry the invitation

**Files:**
- Modify: `client/src/app/signup/signup.{ts,html}`, `client/src/app/login/login.{ts,html}`, `client/src/app/_core/api/auth-repo.ts` (register request type), `client/src/app/_core/auth` as needed

- [ ] **Step 1:** Sign-up reads `invitation` with `queryParams()` from `@signality/core`, loads the preview, prefills and disables the email, sends `invitation` with the form, and on success navigates as the invitation page does. If `hasAccount` is true, show a message and a link to `/login?invitation=<token>` instead of the form. Bad or expired tokens show the same messages as the invitation page.
- [ ] **Step 2:** Sign-in with the parameter prefills the email (editable), and after signing in calls accept and navigates. If the preview says the person has no account, link to `/signup?invitation=<token>`. A 403 from accept shows the mismatch message with a sign-out button.
- [ ] **Step 3:** Run `cd client && npx eslint . && npx ng build`. Then in the browser: follow a link as a new person, sign up, and arrive in the workspace without the onboarding page (Review Focus 4: also open `/signup?invitation=` for an existing account's link and `/login?invitation=` for a new one).

### Task 7: Workspace members page

**Files:**
- Modify: `client/src/app/workspace-members/workspace-members.{ts,html}`, `client/src/app/_core/mutations/workspace-member-mutation.ts`, `client/src/app/_core/api/user-repo.ts`, `routes/web.go`
- Delete: `handlers/members` `Store` and `StoreMember`; `client/src/app/workspace-members/add-member-dialog/` (replace with `invite-member-dialog/`)

- [ ] **Step 1:** Replace the add-member dialog with `vel-invite-member-dialog` (email, role select admin/member) using `InvitationMutation.send`, same open/close and error handling as the old one.
- [ ] **Step 2:** Under the members table, list pending invitations (email, role, "Expires in …" or "Expired", resend, cancel), shown to admins only. Its query is `InvitationQuery.list(workspaceId)`.
- [ ] **Step 3:** Remove the old add-by-email path: `members.Store` and its `Store:` entry in `routes/web.go`, the client mutation and repo method, the dialog and its spec.
- [ ] **Step 4:** Run `go build ./... && go vet ./... && cd client && npx eslint . && npx ng build`. Then in the browser as an admin: invite, see it pending, resend (the log shows a new link), cancel.

### Task 8: Team members page

**Files:**
- Modify: `client/src/app/teams/team-members/team-members.{ts,html}`; create `client/src/app/teams/team-members/invite-team-member-dialog/`

- [ ] **Step 1:** Add an "Invite by email" action beside the existing add-from-workspace popover, opening `vel-invite-team-member-dialog` (email, role lead/member/reporter). Show it to people who may manage the team (the existing `team-permission` helper).
- [ ] **Step 2:** List that team's pending invitations as in Task 7.
- [ ] **Step 3:** Run `cd client && npx eslint . && npx ng build`. Then in the browser as a team lead: invite a stranger, see it pending, resend, cancel; as a plain member, the action isn't shown.

### Task 9: README, end-to-end, clean-up

**Files:**
- Modify: `README.md`

- [ ] **Step 1:** Add an "Invitations" section: the flow in a few sentences, 7-day expiry, `MAIL_MAILER` and `MAIL_FROM_ADDRESS` (with `log` for local and Resend for production), that production runs `./app queue:work`, and the Review Focus 5 behavior. Fix the Production section so it mentions the worker, and the Layout table for `mails/` and `resources/`.
- [ ] **Step 2:** Walk the whole flow in the browser: an admin invites a new person; the person follows the link, signs up, and lands in the workspace; a lead invites a stranger to a team and the stranger lands on the team.
- [ ] **Step 3:** Run `go vet ./... && gofmt -l . && cd client && npx eslint . && npx ng build && npx ng test --watch=false`. Expected: all pass; the unit tests that existed still pass.
- [ ] **Step 4:** Delete the throwaway data: the `@example.test` users, and the workspaces they created, with `psql` against `velocity`. Confirm `select count(*) from users` is back to the original single user.
