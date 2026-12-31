// Package mentionables lists the people whom a text can mention.
package mentionables

import (
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

func Index(r *web.Request) *web.Response {
	workspace, thread, err := access.Thread(r)
	if err != nil {
		return web.Fail(err)
	}

	among, err := members(r, &workspace)
	if err != nil {
		return web.Fail(err)
	}

	// A draft sprint lists its team, whom it tells once it is no longer a draft.
	if sprint, ok := thread.(*models.Sprint); ok {
		ids, err := models.TeamViewers(r, workspace.ID, sprint.TeamID, among)
		if err != nil {
			return web.Fail(err)
		}

		return respond(r, ids)
	}

	ids, err := thread.Viewers(r, among)
	if err != nil {
		return web.Fail(err)
	}

	return respond(r, ids)
}

// Team lists the people whom a new issue of the team can mention.
func Team(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	among, err := members(r, &workspace)
	if err != nil {
		return web.Fail(err)
	}
	ids, err := models.IssueViewers(r, workspace.ID, team.ID, nil, among)
	if err != nil {
		return web.Fail(err)
	}

	return respond(r, ids)
}

// members is everyone in the workspace but the user: mentioning yourself tells
// nobody.
func members(r *web.Request, workspace *models.Workspace) ([]uuid.UUID, error) {
	return db.Table("workspace_user").
		WhereEq("workspace_id", workspace.ID).
		Where("user_id", "!=", r.User[models.User]().ID).
		Pluck[uuid.UUID](r, "user_id")
}

func respond(r *web.Request, ids []uuid.UUID) *web.Response {
	users, err := model.Query[models.User]().
		WhereIn("id", ids).
		OrderBy("first_name").
		OrderBy("last_name").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	people := make([]models.Author, len(users))
	for i, user := range users {
		people[i] = models.Author{
			ID: user.ID, FirstName: user.FirstName, LastName: user.LastName, Thumbnail: user.Thumbnail,
		}
	}

	return web.JSON(people)
}
