package activities

import (
	"uuid"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
)

type activity struct {
	models.Activity
	CreatedBy models.Author `json:"createdBy"`
}

func Index(r *web.Request) *web.Response {
	workspace, thread, err := access.Thread(r)
	if err != nil {
		return web.Fail(err)
	}

	query := model.Query[models.Activity]().WhereEq(thread.Subject().Column())
	if sprint, ok := thread.(*models.Sprint); ok {
		user := r.User[models.User]()
		reporter, err := sprint.IsReporter(r, &workspace, user.ID)
		if err != nil {
			return web.Fail(err)
		}
		// A reporter reads of their own issues only.
		if reporter {
			query = query.WhereRaw("related_issue_id is null or related_issue_id in (select id from issues where created_by_id = ?)", user.ID)
		}
	}

	records, err := query.OrderByDesc("created_at").OrderByDesc("id").Get(r)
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
