package timespent

import (
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

func Show(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	spent, err := workspace.TimeSpentOn(r, &issue, r.User[models.User]())
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(spent)
}
