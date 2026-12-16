package activities

import (
	"uuid"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

type activity struct {
	models.Activity
	CreatedBy models.Author `json:"createdBy"`
}

// Index lists the issue's history, newest first.
func Index(r *web.Request) *web.Response {
	_, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	records, err := model.Query[models.Activity]().
		WhereEq("issue_id", issue.ID).
		OrderByDesc("created_at").
		OrderByDesc("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	ids := make([]*uuid.UUID, len(records))
	for i, record := range records {
		ids[i] = record.CreatedByID
	}
	authorOf, err := models.Authors(r, ids)
	if err != nil {
		return web.Fail(err)
	}

	history := make([]activity, len(records))
	for i, record := range records {
		history[i] = activity{Activity: record, CreatedBy: authorOf(record.CreatedByID)}
	}

	return web.JSON(history)
}
