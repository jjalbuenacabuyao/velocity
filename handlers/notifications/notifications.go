package notifications

import (
	"slices"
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

// mine is the user's notifications about what they may still see: the same
// rules as policies.ViewIssue, VisibleSprints and Visibility.Scope.
func mine(workspace *models.Workspace, user *models.User, visibility models.Visibility) *model.Builder[models.Notification] {
	query := model.Query[models.Notification]().
		WhereEq("workspace_id", workspace.ID).
		WhereEq("recipient_id", user.ID).
		WhereRaw("sprint_id is null or sprint_id in (select id from sprints where "+models.SprintNotHidden+")",
			user.ID, models.SprintDraft)
	if visibility.All {
		return query
	}

	seen := visibility.Scope(db.Table("issues").WhereEq("issues.workspace_id", workspace.ID)).Select("issues.id")
	teams := slices.Concat(visibility.Teams, visibility.ReporterTeams)
	sprints := db.Table("sprints").WhereIn("team_id", teams).Select("id")
	reporting := db.Table("sprints").WhereIn("team_id", visibility.ReporterTeams).Select("id")
	own := db.Table("issues").WhereEq("created_by_id", user.ID).Select("id")

	return query.
		WhereGroup(func(q *model.Builder[models.Notification]) *model.Builder[models.Notification] {
			return q.WhereIn("issue_id", seen).OrWhereGroup(func(q *model.Builder[models.Notification]) *model.Builder[models.Notification] {
				return q.WhereIn("sprint_id", sprints)
			})
		}).
		// A sprint's notification that names an issue: a reporter reads of their
		// own issues only.
		WhereGroup(func(q *model.Builder[models.Notification]) *model.Builder[models.Notification] {
			return q.WhereNull("related_issue_id").
				OrWhereGroup(func(q *model.Builder[models.Notification]) *model.Builder[models.Notification] {
					return q.WhereNotIn("sprint_id", reporting)
				}).
				OrWhereGroup(func(q *model.Builder[models.Notification]) *model.Builder[models.Notification] {
					return q.WhereIn("related_issue_id", own)
				})
		})
}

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
