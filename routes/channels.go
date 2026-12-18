package routes

import (
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

func Channels(channel *routing.Channels) {
	channel.Private("workspaces.{workspace}.users.{user}", workspaceUser)
}

func workspaceUser(r *web.Request, user *models.User) (bool, error) {
	if r.PathValue("user") != user.ID.String() {
		return false, nil
	}

	if _, err := access.Workspace(r, policies.ViewWorkspace); err != nil {
		return false, err
	}

	return true, nil
}
