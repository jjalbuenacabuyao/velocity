package myteamroles

import (
	"uuid"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
)

type teamRole struct {
	TeamID uuid.UUID       `json:"teamId"`
	Role   models.TeamRole `json:"role"`
}

// Index lists the caller's role in each team of a workspace they belong to, so
// the client can tell which teams they lead.
func Index(r *web.Request) *web.Response {
	workspace, _, err := access.WorkspaceQuery(r)
	if err != nil {
		return web.Fail(err)
	}

	teams, err := model.Related[models.UserTeam](r.User[models.User](), "teams").
		WhereEq("teams.workspace_id", workspace.ID).
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	roles := make([]teamRole, len(teams))
	for i, team := range teams {
		roles[i] = teamRole{TeamID: team.ID, Role: team.Join.Role}
	}

	return web.JSON(roles)
}
