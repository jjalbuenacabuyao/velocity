package comments

import (
	"net/http"
	"slices"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

// Content is checked in the handlers, so that a blank comment answers the same
// way whether it was empty or only held markup the sanitizer removes.
type StoreComment struct {
	Content         string     `json:"content"`
	ParentCommentID *uuid.UUID `json:"parentCommentId"`
}

type UpdateComment struct {
	Content string `json:"content"`
}

// comment is how the API describes one.
type comment struct {
	models.Comment
	CreatedBy models.Author `json:"createdBy"`
	Replies   []comment     `json:"replies"`
	// Attachments are always empty: uploads aren't on this server yet.
	Attachments []struct{} `json:"attachments"`
}

func describe(record models.Comment, authorOf func(*uuid.UUID) models.Author) comment {
	return comment{
		Comment:     record,
		CreatedBy:   authorOf(record.CreatedByID),
		Replies:     []comment{},
		Attachments: []struct{}{},
	}
}

// Index lists the issue's comments, newest first, each with its replies in the
// order they were written.
func Index(r *web.Request) *web.Response {
	_, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	records, err := model.Query[models.Comment]().
		WhereEq("issue_id", issue.ID).
		OrderBy("created_at").
		OrderBy("id").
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

	replies := map[uuid.UUID][]comment{}
	for _, record := range records {
		if parent := record.ParentCommentID; parent != nil {
			replies[*parent] = append(replies[*parent], describe(record, authorOf))
		}
	}

	threads := []comment{}
	for _, record := range records {
		if record.ParentCommentID == nil {
			thread := describe(record, authorOf)
			thread.Replies = append(thread.Replies, replies[record.ID]...)
			threads = append(threads, thread)
		}
	}
	slices.Reverse(threads)

	return web.JSON(threads)
}

func Store(r *web.Request) *web.Response {
	_, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreComment]()
	if err != nil {
		return web.Fail(err)
	}

	content := models.SanitizeRichText(form.Content)
	if content == "" {
		return web.Abortf(http.StatusBadRequest, "A comment needs some text")
	}

	if form.ParentCommentID != nil {
		parent, err := model.Query[models.Comment]().
			WhereEq("issue_id", issue.ID).
			WhereEq("id", *form.ParentCommentID).
			First(r)
		if db.IsNotFound(err) {
			return web.Abortf(http.StatusBadRequest, "Invalid parent comment")
		}
		if err != nil {
			return web.Fail(err)
		}
		if parent.ParentCommentID != nil {
			return web.Abortf(http.StatusBadRequest, "Cannot reply to a reply")
		}
	}

	user := r.User[models.User]()
	record := models.Comment{
		IssueID:         issue.ID,
		ParentCommentID: form.ParentCommentID,
		CreatedByID:     &user.ID,
		Content:         content,
	}
	if err := model.Create(r, &record); err != nil {
		return web.Fail(err)
	}

	return respond(r, record, web.Created)
}

func Update(r *web.Request) *web.Response {
	_, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	record, err := find(r, issue)
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, policies.OwnComment(&record, "edit")); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateComment]()
	if err != nil {
		return web.Fail(err)
	}

	content := models.SanitizeRichText(form.Content)
	if content == "" {
		return web.Abortf(http.StatusBadRequest, "A comment needs some text")
	}
	if err := model.Update(r, &record, db.Values{"content": content}); err != nil {
		return web.Fail(err)
	}

	return respond(r, record, web.JSON)
}

// Destroy deletes the comment and the replies under it.
func Destroy(r *web.Request) *web.Response {
	_, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	record, err := find(r, issue)
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, policies.OwnComment(&record, "delete")); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &record); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// find returns the comment in the route, if it's on this issue.
func find(r *web.Request, issue models.Issue) (models.Comment, error) {
	return model.Query[models.Comment]().WhereEq("issue_id", issue.ID).FromRoute(r, "comment")
}

func respond(r *web.Request, record models.Comment, with func(any) *web.Response) *web.Response {
	authorOf, err := models.Authors(r, []*uuid.UUID{record.CreatedByID})
	if err != nil {
		return web.Fail(err)
	}

	return with(describe(record, authorOf))
}
