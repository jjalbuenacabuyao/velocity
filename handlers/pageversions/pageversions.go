// Package pageversions is a page's history, for those who may edit the page.
package pageversions

import (
	"net/http"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/handlers/pages"
	"app/models"
	"app/policies"
)

type summary struct {
	ID           uuid.UUID     `json:"id"`
	Title        string        `json:"title"`
	RestoredFrom *time.Time    `json:"restoredFrom"`
	CreatedAt    time.Time     `json:"createdAt"`
	UpdatedAt    time.Time     `json:"updatedAt"`
	CreatedBy    models.Author `json:"createdBy"`
}

type version struct {
	summary
	Content string `json:"content"`
}

// Index lists the page's versions, the latest first: that one is what the page
// says now.
func Index(r *web.Request) *web.Response {
	_, page, err := access.Page(r, policies.EditPage)
	if err != nil {
		return web.Fail(err)
	}

	records, err := model.Related[models.PageVersion](&page, "versions").
		Select("id", "page_id", "created_by_id", "title", "restored_from", "created_at", "updated_at").
		OrderByDesc("created_at").
		OrderByDesc("id").
		Get[models.PageVersion](r)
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

	summaries := make([]summary, len(records))
	for i, record := range records {
		summaries[i] = summarize(record, authorOf)
	}

	return web.JSON(summaries)
}

func Show(r *web.Request) *web.Response {
	_, page, err := access.Page(r, policies.EditPage)
	if err != nil {
		return web.Fail(err)
	}
	record, err := model.Related[models.PageVersion](&page, "versions").FromRoute(r, "version")
	if err != nil {
		return web.Fail(err)
	}

	authorOf, err := models.Authors(r, []*uuid.UUID{record.CreatedByID})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(version{summary: summarize(record, authorOf), Content: record.Content})
}

func Restore(r *web.Request) *web.Response {
	_, page, err := access.Page(r, policies.EditPage)
	if err != nil {
		return web.Fail(err)
	}
	record, err := model.Related[models.PageVersion](&page, "versions").FromRoute(r, "version")
	if err != nil {
		return web.Fail(err)
	}

	if err := page.Restore(r, r.User[models.User]().ID, &record); err != nil {
		if db.IsNotFound(err) {
			return web.Abort(http.StatusNotFound)
		}

		return web.Fail(err)
	}

	return pages.Respond(r, page, web.JSON)
}

func summarize(record models.PageVersion, authorOf func(*uuid.UUID) models.Author) summary {
	return summary{
		ID:           record.ID,
		Title:        record.Title,
		RestoredFrom: record.RestoredFrom,
		CreatedAt:    record.CreatedAt,
		UpdatedAt:    record.UpdatedAt,
		CreatedBy:    authorOf(record.CreatedByID),
	}
}
