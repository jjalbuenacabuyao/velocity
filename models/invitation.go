package models

import (
	"context"
	"net/http"
	"strings"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/mail"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/mails"
)

const InvitationLifetime = 7 * 24 * time.Hour

// Invitation asks an email address to join a workspace, or one of its teams.
// A row is a pending invitation: accepting or cancelling it deletes it. Role is
// a WorkspaceRole, or a TeamRole when there is a team.
type Invitation struct {
	ID          uuid.UUID  `json:"id"`
	WorkspaceID uuid.UUID  `json:"workspaceId"`
	TeamID      *uuid.UUID `json:"teamId"`
	Email       string     `json:"email"`
	Role        string     `json:"role"`
	TokenHash   string     `json:"-"`
	InvitedByID uuid.UUID  `json:"invitedById"`
	ExpiresAt   time.Time  `json:"expiresAt"`
	CreatedAt   time.Time  `json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`
}

func (i Invitation) Expired() bool {
	return !time.Now().Before(i.ExpiresAt)
}

func FindInvitation(ctx context.Context, token string) (Invitation, error) {
	return model.Query[Invitation]().WhereEq("token_hash", HashToken(token)).First(ctx)
}

type InvitationBatch struct {
	Sent    []Invitation        `json:"sent"`
	Skipped []SkippedInvitation `json:"skipped"`
}

type SkippedInvitation struct {
	Email  string `json:"email"`
	Reason string `json:"reason"`
}

// InviteAll invites each address to the workspace, or to the team when there is
// one, and skips those that can't be invited there. Call it with the workspace
// locked.
func (w *Workspace) InviteAll(ctx context.Context, inviter *User, team *Team, emails []string, role string) (InvitationBatch, error) {
	batch := InvitationBatch{Sent: []Invitation{}, Skipped: []SkippedInvitation{}}

	for _, email := range emails {
		reason, err := w.refusalToInvite(ctx, team, email)
		if err != nil {
			return InvitationBatch{}, err
		}
		if reason != "" {
			batch.Skipped = append(batch.Skipped, SkippedInvitation{Email: email, Reason: reason})
			continue
		}

		invitation, err := w.invite(ctx, inviter, team, email, role)
		if err != nil {
			return InvitationBatch{}, err
		}
		batch.Sent = append(batch.Sent, invitation)
	}

	return batch, nil
}

func (w *Workspace) refusalToInvite(ctx context.Context, team *Team, email string) (string, error) {
	user, err := model.Query[User]().WhereEq("email", email).First(ctx)
	if db.IsNotFound(err) {
		return "", nil
	}
	if err != nil {
		return "", err
	}

	if team != nil {
		teamRole, err := team.RoleOf(ctx, user.ID)
		if err != nil {
			return "", err
		}
		if teamRole != "" {
			return "Already a team member", nil
		}
	}

	role, err := w.RoleOf(ctx, user.ID)
	switch {
	case err != nil || role == "":
		return "", err
	case team != nil:
		return "Already in the workspace, so add them from the list", nil
	}

	return "Already a member", nil
}

// invite sends one invitation. An address that is already invited there gets a
// new link instead of a second invitation.
func (w *Workspace) invite(ctx context.Context, inviter *User, team *Team, email, role string) (Invitation, error) {
	email = strings.ToLower(strings.TrimSpace(email))

	query := model.Query[Invitation]().WhereEq("workspace_id", w.ID).WhereEq("email", email)
	if team == nil {
		query = query.WhereNull("team_id")
	} else {
		query = query.WhereEq("team_id", team.ID)
	}

	invitation, err := query.First(ctx)
	if db.IsNotFound(err) {
		invitation = Invitation{WorkspaceID: w.ID, Email: email}
		if team != nil {
			invitation.TeamID = &team.ID
		}
	} else if err != nil {
		return Invitation{}, err
	}

	if err := invitation.issue(ctx, inviter, role); err != nil {
		return Invitation{}, err
	}

	return invitation, nil
}

// Resend gives the invitation a new link and a new expiry, and sends it again.
// Call it with the workspace locked.
func (i Invitation) Resend(ctx context.Context, inviter *User) (Invitation, error) {
	if err := i.issue(ctx, inviter, i.Role); err != nil {
		return Invitation{}, err
	}

	return i, nil
}

// issue saves the invitation with the role, a new token and a new expiry, and
// queues the email that carries the token. The queue waits for the transaction
// to commit.
func (i *Invitation) issue(ctx context.Context, inviter *User, role string) error {
	token, hash, err := NewToken()
	if err != nil {
		return err
	}

	expiresAt := time.Now().UTC().Add(InvitationLifetime)

	if i.ID == uuid.Nil() {
		i.Role, i.TokenHash, i.InvitedByID, i.ExpiresAt = role, hash, inviter.ID, expiresAt
		err = model.Create(ctx, i)
	} else {
		// Update writes only what differs from the fields, so it sets them.
		err = model.Update(ctx, i, db.Values{
			"role":          role,
			"token_hash":    hash,
			"invited_by_id": inviter.ID,
			"expires_at":    expiresAt,
		})
	}
	if err != nil {
		return err
	}

	workspace, err := model.Find[Workspace](ctx, i.WorkspaceID)
	if err != nil {
		return err
	}

	var teamName string
	if i.TeamID != nil {
		team, err := model.Find[Team](ctx, *i.TeamID)
		if err != nil {
			return err
		}
		teamName = team.Name
	}

	return mail.To(mail.Addr(i.Email)).Queue(ctx, mails.Invitation{
		Token:         token,
		InviterName:   inviter.FirstName + " " + inviter.LastName,
		WorkspaceName: workspace.Name,
		TeamName:      teamName,
		Role:          i.Role,
		ExpiresAt:     i.ExpiresAt,
	})
}

type InvitationStatus string

const (
	InvitationPending InvitationStatus = "pending"
	InvitationExpired InvitationStatus = "expired"
	InvitationVoid    InvitationStatus = "void"
)

type InvitationPreview struct {
	Status        InvitationStatus `json:"status"`
	WorkspaceID   uuid.UUID        `json:"workspaceId"`
	WorkspaceName string           `json:"workspaceName"`
	TeamID        *uuid.UUID       `json:"teamId"`
	TeamName      *string          `json:"teamName"`
	InviterName   string           `json:"inviterName"`
	Role          string           `json:"role"`
	Email         string           `json:"email"`
	HasAccount    bool             `json:"hasAccount"`
	SignedIn      bool             `json:"signedIn"`
}

func (i Invitation) Preview(ctx context.Context, viewer *User) (InvitationPreview, error) {
	workspace, err := model.Find[Workspace](ctx, i.WorkspaceID)
	if err != nil {
		return InvitationPreview{}, err
	}

	preview := InvitationPreview{
		Status:        InvitationPending,
		WorkspaceID:   workspace.ID,
		WorkspaceName: workspace.Name,
		TeamID:        i.TeamID,
		Role:          i.Role,
		Email:         i.Email,
		SignedIn:      viewer != nil,
	}

	if i.TeamID != nil {
		team, err := model.Find[Team](ctx, *i.TeamID)
		if err != nil {
			return InvitationPreview{}, err
		}
		preview.TeamName = &team.Name
	}

	inviter, err := model.Find[User](ctx, i.InvitedByID)
	if err != nil {
		return InvitationPreview{}, err
	}
	preview.InviterName = inviter.FirstName + " " + inviter.LastName

	preview.HasAccount, err = model.Query[User]().WhereEq("email", i.Email).Exists(ctx)
	if err != nil {
		return InvitationPreview{}, err
	}

	switch mayInvite, err := i.senderMayInvite(ctx); {
	case err != nil:
		return InvitationPreview{}, err
	case i.Expired():
		preview.Status = InvitationExpired
	case !mayInvite:
		preview.Status = InvitationVoid
	}

	return preview, nil
}

// senderMayInvite reports whether whoever sent the invitation still has the
// right to: an admin for the workspace, an admin or the team's lead for a team.
func (i Invitation) senderMayInvite(ctx context.Context) (bool, error) {
	workspace, err := model.Find[Workspace](ctx, i.WorkspaceID)
	if err != nil {
		return false, err
	}

	role, err := workspace.RoleOf(ctx, i.InvitedByID)
	if err != nil {
		return false, err
	}
	if role == RoleAdmin || i.TeamID == nil {
		return role == RoleAdmin, nil
	}

	team, err := model.Find[Team](ctx, *i.TeamID)
	if err != nil {
		return false, err
	}
	teamRole, err := team.RoleOf(ctx, i.InvitedByID)

	return teamRole == TeamRoleLead, err
}

// Accept puts the user in the workspace, or the team, with the invited role,
// and deletes the invitation. Call it inside a transaction.
func (i Invitation) Accept(ctx context.Context, user *User) error {
	gone := web.Errorf(http.StatusNotFound, "This invitation is no longer valid")

	workspace, err := model.Query[Workspace]().WhereEq("id", i.WorkspaceID).LockForUpdate().First(ctx)
	if db.IsNotFound(err) {
		return gone
	}
	if err != nil {
		return err
	}

	// Someone may have used or cancelled it while we waited for the lock.
	i, err = model.Query[Invitation]().WhereEq("id", i.ID).First(ctx)
	if db.IsNotFound(err) {
		return gone
	}
	if err != nil {
		return err
	}

	mayInvite, err := i.senderMayInvite(ctx)
	if err != nil {
		return err
	}
	if i.Expired() || !mayInvite {
		return web.Errorf(http.StatusGone, "This invitation has expired or was withdrawn")
	}
	if !strings.EqualFold(user.Email, i.Email) {
		return web.Errorf(http.StatusForbidden, "This invitation was sent to a different email address")
	}

	role, err := workspace.RoleOf(ctx, user.ID)
	if err != nil {
		return err
	}

	if i.TeamID == nil {
		err = i.joinWorkspace(ctx, &workspace, user, role)
	} else {
		err = i.joinTeam(ctx, &workspace, user, role)
	}
	if err != nil {
		return err
	}

	return model.Delete(ctx, &i)
}

// joinWorkspace adds the user with the invited role. A member who is invited as
// an admin becomes one; nobody is made less than they are.
func (i Invitation) joinWorkspace(ctx context.Context, workspace *Workspace, user *User, role WorkspaceRole) error {
	switch {
	case role == "":
		return model.AttachWith(ctx, workspace, map[uuid.UUID]db.Values{
			user.ID: {"role": WorkspaceRole(i.Role)},
		}, "members")
	case role == RoleMember && WorkspaceRole(i.Role) == RoleAdmin:
		return model.UpdateJoinRow(ctx, workspace, user.ID, db.Values{"role": RoleAdmin}, "members")
	}

	return nil
}

func (i Invitation) joinTeam(ctx context.Context, workspace *Workspace, user *User, role WorkspaceRole) error {
	if role == "" {
		err := model.AttachWith(ctx, workspace, map[uuid.UUID]db.Values{
			user.ID: {"role": RoleMember},
		}, "members")
		if err != nil {
			return err
		}
	}

	team, err := model.Find[Team](ctx, *i.TeamID)
	if err != nil {
		return err
	}

	teamRole, err := team.RoleOf(ctx, user.ID)
	if err != nil || teamRole != "" {
		return err
	}

	return model.AttachWith(ctx, &team, map[uuid.UUID]db.Values{
		user.ID: {"role": TeamRole(i.Role)},
	}, "members")
}
