# Invitations by email: design

Status: draft, waiting for approval.

## Intent

Today the only way to put someone in a workspace is for an admin to type the
email of a person who already has an account (`handlers/members` `Store`).
Everyone else gets "No user found with that email". The people an admin wants to
add are mostly people with no account yet.

Admins and team leads should be able to invite someone by email. The person
gets a link, follows it, creates an account if they need one, and lands in the
workspace (or the team) with the role they were invited with.

## Goals

- An admin can invite an email address to the workspace as an `admin` or a
  `member`.
- An admin or a team's lead can invite an email address to a team as a `lead`,
  `member` or `reporter`. A person who isn't in the workspace yet joins it as a
  `member` as well.
- Someone with no account follows the link, signs up with the email fixed, and
  is in. Signing up and joining are one step.
- Someone with an account follows the link, signs in, and is in.
- Pending invitations are listed where members are listed, and can be resent
  and cancelled.
- An invitation works once, for one address, for 7 days.

## Non-goals

- A shareable link that isn't tied to an email address.
- Inviting through anything but email (SMS, Slack), bulk or CSV invites, a
  custom message from the inviter, joining by email domain.
- Realtime events for invitations. Like other membership changes, they appear
  when someone returns to the tab or reloads.
- Email verification for ordinary sign-ups. Only the invited address is proven,
  by the link itself.
- A history of accepted or cancelled invitations.

## Anti-goals

These make it a failure even if it appears to work:

- A link that someone with a different email address can use.
- A team lead who can make anyone a workspace admin. A team invitation only ever
  makes a newcomer a plain workspace `member`.
- A working link recoverable from a copy of the database.
- An email that goes out for an invitation that was rolled back, or an
  invitation that stays after its email failed for good.
- An invitation that still grants access after its sender has lost the right to
  send it.

## Constraints

- Follow AGENTS.md. In particular: the access check is the first thing in each
  handler, anything that depends on who is in a workspace takes `workspace.Lock`
  inside its transaction, deleted users' rows are accounted for in
  `models.DeleteAccount`, and no tests unless asked.
- Mail uses the framework's `mail` package. Check `mail.md`, `views.md` and
  `queues.md` in the installed docs before writing it.
- Locally `MAIL_MAILER=log` writes the email, link included, to the log. That
  is how to try it without a provider.
- The app has no `resources/` directory, so mail views need
  `resources/views`, a `resources/resources.go` that embeds it, and the `Views`
  option in `bootstrap/app.go`, as `views.md` describes for new applications.
- Queued mail needs a queue worker. `laravel dev` runs one. Production has to
  run `./app queue:work`, which the README doesn't say yet.

## Approaches

1. **An invitation row with a random token (chosen).** The email links to an
   Angular page `/invitations/<token>`. The table stores a SHA-256 hash of the
   token. Pending list, resend, cancel and expiry all come from the row.
2. **The framework's signed URLs plus a row.** The signature covers the exact
   server URL, but the link must open an Angular page, so an extra server route
   would validate and redirect. The same table is still needed. More moving
   parts and nothing saved.
3. **A shareable join link per workspace or team.** Simplest, but not tied to an
   email, can't carry a role per person, and sends nothing. Dropped.

## Design

### Data

A new `invitations` table, one row per pending invitation. A row that exists is
pending: accepting or cancelling deletes it.

| Column | Notes |
| --- | --- |
| `id` | UUID, primary |
| `workspace_id` | Cascade on delete |
| `team_id` | Nullable. Set for a team invitation. Cascade on delete |
| `email` | Lowercase |
| `role` | A `WorkspaceRole` when `team_id` is null, a `TeamRole` otherwise |
| `token_hash` | SHA-256 of the token, unique |
| `invited_by_id` | References `users`, cascade on delete |
| `expires_at` | 7 days after it was sent or resent |
| timestamps | |

One pending invitation per address and scope: unique on (`workspace_id`,
`email`) where `team_id` is null, and on (`team_id`, `email`) where it isn't.
Sending to an address that is already pending resends instead of failing.

The token is 32 random bytes from `crypto/rand`, base64url. It is shown only in
the email. Resending makes a new token and a new expiry, because the old one
can't be recovered.

`invited_by_id` cascades like `views.created_by_id`, so deleting an account
removes the invitations that person sent. Say so in `DeleteAccount`'s doc
comment.

### Server

Sending and managing, under `workspaces/{workspace}` and
`workspaces/{workspace}/teams/{team}`, in packages `workspaceinvitations` and
`teaminvitations`:

- `Index`, `Store`, `Destroy`, and a resend route, for both scopes.
- Workspace scope: `access.Workspace` with `policies.ManageWorkspace` (admins).
- Team scope: `access.Team` with `policies.ManageTeam` (admins and the team's
  leads).
- `Store` takes `workspace.Lock`, validates the email and role, refuses a
  workspace invitation for someone already in the workspace and a team
  invitation for someone already in the team ("already a member"), refuses a
  team invitation for a workspace member (use the existing add-to-team
  list instead), creates or resends the row, and calls
  `mail.To(mail.Addr(email)).Queue(ctx, mails.Invitation{...})` inside the
  transaction, so a rollback sends nothing.
- Throttled per user, as `register` is.

Public, in package `invitations`, outside the authenticated group:

- `GET /api/invitations/{token}` returns what the page needs to show: the
  workspace and team names, who invited them, the role, the email, whether an
  account with that email exists, and whether the visitor is signed in. An
  unknown token is a 404. An expired or void one says so, so the page can ask
  for a new link.
- `POST /api/invitations/{token}/accept`, signed in only. The signed-in user's
  email must equal the invitation's (case-insensitively), otherwise 403.
- Both are throttled per IP.

Accepting, in one transaction with the workspace locked:

1. Find by hash; refuse if expired.
2. Refuse if the sender can no longer send it: for a workspace invitation, they
   must still be an admin; for a team one, still an admin or the team's lead.
3. Workspace invitation: attach as the invited role. If the person is already
   a member, only raise them to `admin` when invited as one; never lower a role.
4. Team invitation: attach to the workspace as `member` if they aren't in it,
   then to the team with the invited role. Already in the team: leave it.
5. Delete the invitation.

Sign-up: `registrations.Store` takes an optional `invitation` token. When it is
there, the email comes from the invitation (a different one is refused), and
creating the user and accepting happen in one transaction, then the user is
logged in. If that email already has an account, it fails with a message to
sign in instead.

The mail is `mails/invitation.go` with `resources/views/mails/invitation.html`,
using the framework's layout and button. It says who invited them, to what, in
which role, when the link stops working, and that they can ignore it otherwise.
Its link is `APP_URL` + `/invitations/<token>`.

`models/invitation.go` holds the model, token creation and hashing, and
`Expired`. Deleting a workspace or a team removes its invitations through the
cascades.

### Client

Following `client/CLAUDE.md`: an `invitation-repo`, `invitation-query` and
`invitation-mutation` triplet, an `Invitation` type, and `vel-` selectors.

- A public route `invitations/:token`, with no guard. It shows the invitation
  and then:
  - signed in with the invited email: an "Accept" button, then the workspace (or
    team) page;
  - signed in as someone else: says so, and offers to sign out;
  - signed out, no account: leads to the sign-up page with the invitation;
  - signed out, has an account: leads to the sign-in page with the invitation;
  - expired or unknown: says so.
- Sign-up reads the `invitation` query parameter, shows the email locked, and
  sends the token. Sign-in with the parameter accepts afterwards.
- The workspace members page: the "Add member" dialog becomes "Invite member"
  (email and role), and a list of pending invitations with resend and cancel.
- The team members page: an "Invite by email" path beside the existing
  add-from-workspace popover (email and role), and that team's pending
  invitations.
- The old add-by-email dialog, its mutation and `members.Store` go away.
- A new account that arrives through an invitation already has a workspace, so
  the onboarding guard doesn't ask it to create one.

### Also

- README: the invitation flow, `MAIL_MAILER` and `MAIL_FROM_ADDRESS`, and that
  production needs a queue worker.

## Calls I made

Marked so they can be checked:

- Invitations last 7 days.
- An invitation is only as good as its sender at the moment it is accepted.
- Sending to a pending address resends, rather than failing.
- Accepting never lowers a role.
- Each page lists its own scope: the workspace page the workspace's
  invitations, the team page that team's.
- No clean-up of expired rows. They stay listed as expired, and can be resent or
  cancelled.
- The old add-by-email path is removed rather than kept next to invitations.

## Left to the builder

Route and package names, the exact wording of messages, how the sign-in page
carries the invitation through to accepting it, the table's partial unique
indexes if the schema builder can't express them, and the layout of the
pending list.
