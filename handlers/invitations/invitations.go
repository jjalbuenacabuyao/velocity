package invitations

import (
	"context"
	"net/http"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/web"

	"app/models"
)

// Accepted is where the person who accepted an invitation should go.
type Accepted struct {
	WorkspaceID uuid.UUID  `json:"workspaceId"`
	TeamID      *uuid.UUID `json:"teamId"`
}

// Show describes an invitation to whoever holds its link, signed in or not.
func Show(r *web.Request) *web.Response {
	invitation, err := models.FindInvitation(r, r.PathValue("token"))
	if db.IsNotFound(err) {
		return notFound()
	}
	if err != nil {
		return web.Fail(err)
	}

	preview, err := invitation.Preview(r, r.User[models.User]())
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(preview)
}

// Accept puts the signed-in user in, if the invitation was sent to their
// address.
func Accept(r *web.Request) *web.Response {
	user := r.User[models.User]()

	invitation, err := models.FindInvitation(r, r.PathValue("token"))
	if db.IsNotFound(err) {
		return notFound()
	}
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		return invitation.Accept(ctx, user)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(Accepted{WorkspaceID: invitation.WorkspaceID, TeamID: invitation.TeamID})
}

func notFound() *web.Response {
	return web.Abortf(http.StatusNotFound, "This invitation is no longer valid")
}
