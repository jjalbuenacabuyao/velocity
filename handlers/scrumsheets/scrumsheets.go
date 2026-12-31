package scrumsheets

import (
	"net/http"
	"slices"
	"time"

	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

// longestPeriod bounds how many days are worked out for tasks that repeat
// without an end.
const longestPeriod = 100 * 24 * time.Hour

// Period keeps the tasks that are under way at any time in it.
type Period struct {
	From time.Time `json:"from"`
	To   time.Time `json:"to"`
}

func (p *Period) Rules() validation.Rules {
	return validation.For(p,
		rule.Field(&p.From, rule.Required),
		rule.Field(&p.To, rule.Required, rule.After(&p.From)),
	)
}

// Index lists the people whose scrumsheets the user may see.
func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	owners, err := workspace.ScrumsheetOwners(r, r.User[models.User]())
	if err != nil {
		return web.Fail(err)
	}
	members, err := owners.OrderBy("users.first_name").OrderBy("users.last_name").OrderBy("users.id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	users := make([]models.User, len(members))
	for i, member := range members {
		users[i] = member.User
	}

	return web.JSON(users)
}

// Show lists the tasks on someone's scrumsheet in a period.
func Show(r *web.Request) *web.Response {
	workspace, ownerID, err := access.Scrumsheet(r)
	if err != nil {
		return web.Fail(err)
	}

	period, err := r.Query[Period]()
	if err != nil {
		return web.Fail(err)
	}

	if period.To.Sub(period.From) > longestPeriod {
		return web.Fail(web.Errorf(http.StatusBadRequest, "A period can't be longer than 100 days"))
	}

	tasks, err := model.Related[models.ScrumTask](&workspace, "scrum_tasks").
		WhereEq("user_id", ownerID).
		WhereLt("starts_at", period.To.UTC()).
		WhereGt("ends_at", period.From.UTC()).
		OrderBy("starts_at").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}
	repeated, err := workspace.ScrumSeriesDays(r, ownerID, period.From, period.To)
	if err != nil {
		return web.Fail(err)
	}
	tasks = append(tasks, repeated...)
	slices.SortStableFunc(tasks, func(a, b models.ScrumTask) int {
		return a.StartsAt.Compare(b.StartsAt)
	})

	visibility, err := workspace.VisibilityOf(r, r.User[models.User]())
	if err != nil {
		return web.Fail(err)
	}
	described, err := models.DescribeScrumTasks(r, tasks, visibility)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described)
}
