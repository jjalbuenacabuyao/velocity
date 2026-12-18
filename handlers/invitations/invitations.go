package invitations

import (
	"context"
	"net/http"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/web"

	"app/models"
)

type Accepted struct {
	WorkspaceID uuid.UUID  `json:"workspaceId"`
	TeamID      *uuid.UUID `json:"teamId"`
}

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
