// Package subscriptions is whether the user follows an issue.
package subscriptions

import (
	"net/http"

	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

type subscription struct {
	Subscribed bool `json:"subscribed"`
}

func Show(r *web.Request) *web.Response {
	_, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	subscribed, err := issue.SubscribedBy(r, r.User[models.User]().ID)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(subscription{Subscribed: subscribed})
}

func Store(r *web.Request) *web.Response {
	_, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	if err := issue.Subscribe(r, r.User[models.User]().ID); err != nil {
		return web.Fail(err)
	}

	return web.JSON(subscription{Subscribed: true})
}

func Destroy(r *web.Request) *web.Response {
	_, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if issue.AssigneeID != nil && *issue.AssigneeID == user.ID {
		return web.Abortf(http.StatusBadRequest, "Assignees cannot unsubscribe from an issue they are assigned to")
	}
	if err := issue.Unsubscribe(r, user.ID); err != nil {
		return web.Fail(err)
	}

	return web.JSON(subscription{Subscribed: false})
}
