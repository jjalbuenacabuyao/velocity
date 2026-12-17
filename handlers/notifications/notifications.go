// Package notifications lists what happened on the issues a user follows, and
// lets them mark it read.
package notifications

import (
	"strconv"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

const (
	defaultLimit = 30
	maxLimit     = 100
)

type list struct {
	Notifications []models.NotificationDetails `json:"notifications"`
	UnreadCount   int                          `json:"unreadCount"`
}

// Index lists the caller's notifications in the workspace, newest first, with
// how many are unread. It only has those of issues the caller may still see.
func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	role, err := workspace.RoleOf(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}
	visibility, err := workspace.VisibilityFor(r, user, role)
	if err != nil {
		return web.Fail(err)
	}

	limit, offset := page(r)
	records, err := mine(&workspace, user, visibility).
		OrderByDesc("created_at").
		OrderByDesc("id").
		Limit(limit).
		Offset(offset).
		Get(r)
	if err != nil {
		return web.Fail(err)
	}
	unread, err := mine(&workspace, user, visibility).WhereNull("read_at").Count(r)
	if err != nil {
		return web.Fail(err)
	}

	described, err := models.DescribeNotifications(r, records)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(list{Notifications: described, UnreadCount: unread})
}

// Read marks one of the caller's notifications read. Whoever else's it is, it
// isn't found.
func Read(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	record, err := model.Query[models.Notification]().
		WhereEq("workspace_id", workspace.ID).
		WhereEq("recipient_id", user.ID).
		FromRoute(r, "notification")
	if err != nil {
		return web.Fail(err)
	}

	// Reading it again keeps the time it was first read.
	if record.ReadAt == nil {
		if err := model.Update(r, &record, db.Values{"read_at": date.Now(r)}); err != nil {
			return web.Fail(err)
		}
	}

	described, err := models.DescribeNotifications(r, []models.Notification{record})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described[0])
}

// ReadAll marks all of the caller's notifications in the workspace read.
func ReadAll(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	_, err = model.Query[models.Notification]().
		WhereEq("workspace_id", workspace.ID).
		WhereEq("recipient_id", r.User[models.User]().ID).
		WhereNull("read_at").
		Update(r, db.Values{"read_at": date.Now(r)})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// mine is the caller's notifications in the workspace about issues they may see.
func mine(workspace *models.Workspace, user *models.User, visibility models.Visibility) *model.Builder[models.Notification] {
	query := model.Query[models.Notification]().
		WhereEq("workspace_id", workspace.ID).
		WhereEq("recipient_id", user.ID)
	if visibility.All {
		return query
	}

	seen := visibility.Scope(db.Table("issues").WhereEq("issues.workspace_id", workspace.ID)).Select("issues.id")

	return query.WhereIn("issue_id", seen)
}

// page reads how many notifications to skip and take, ignoring what isn't a
// sensible number.
func page(r *web.Request) (limit, offset int) {
	limit, offset = defaultLimit, 0
	if n, err := strconv.Atoi(r.URL.Query().Get("limit")); err == nil && n > 0 {
		limit = min(n, maxLimit)
	}
	if n, err := strconv.Atoi(r.URL.Query().Get("offset")); err == nil && n >= 0 {
		offset = n
	}

	return limit, offset
}
