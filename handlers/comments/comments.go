package comments

import (
	"context"
	"net/http"
	"slices"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/events"
	"app/handlers/access"
	"app/models"
	"app/policies"
)

// Content is checked in the handlers, so that a blank comment answers the same
// way whether it was empty or only held markup the sanitizer removes. A comment
// needs text or a file.
type StoreComment struct {
	Content         string             `json:"content"`
	ParentCommentID *uuid.UUID         `json:"parentCommentId"`
	Attachments     []models.UploadRef `json:"attachments"`
}

// Attachments replaces the comment's files with those it names, which are ones
// the comment already has and finished uploads. Leave it out to keep them.
type UpdateComment struct {
	Content     string              `json:"content"`
	Attachments *[]models.UploadRef `json:"attachments"`
}

// comment is how the API describes one.
type comment struct {
	models.Comment
	CreatedBy   models.Author           `json:"createdBy"`
	Replies     []comment               `json:"replies"`
	Attachments []models.AttachmentView `json:"attachments"`
}

func describe(record models.Comment, authorOf func(*uuid.UUID) models.Author, files []models.AttachmentView) comment {
	return comment{
		Comment:     record,
		CreatedBy:   authorOf(record.CreatedByID),
		Replies:     []comment{},
		Attachments: append([]models.AttachmentView{}, files...),
	}
}

// Index lists the issue's comments, newest first, each with its replies in the
// order they were written.
func Index(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.ViewIssue)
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

	files, err := model.Query[models.Attachment]().
		WhereEq("issue_id", issue.ID).
		WhereNotNull("comment_id").
		OrderBy("created_at").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}
	filesOf := map[uuid.UUID][]models.AttachmentView{}
	for _, file := range models.DescribeAttachments(workspace.ID, files) {
		filesOf[*file.CommentID] = append(filesOf[*file.CommentID], file)
	}

	replies := map[uuid.UUID][]comment{}
	for _, record := range records {
		if parent := record.ParentCommentID; parent != nil {
			replies[*parent] = append(replies[*parent], describe(record, authorOf, filesOf[record.ID]))
		}
	}

	threads := []comment{}
	for _, record := range records {
		if record.ParentCommentID == nil {
			thread := describe(record, authorOf, filesOf[record.ID])
			thread.Replies = append(thread.Replies, replies[record.ID]...)
			threads = append(threads, thread)
		}
	}
	slices.Reverse(threads)

	return web.JSON(threads)
}

func Store(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreComment]()
	if err != nil {
		return web.Fail(err)
	}

	content := models.SanitizeRichText(form.Content)
	files := models.UploadIDs(form.Attachments)
	if content == "" && len(files) == 0 {
		return web.Abortf(http.StatusBadRequest, "A comment needs some text or a file")
	}
	if len(files) > models.MaxAttachmentsPerComment {
		return web.Abortf(http.StatusBadRequest, "A comment can have up to %d files", models.MaxAttachmentsPerComment)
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
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Create(ctx, &record); err != nil {
			return err
		}

		if err := claim(ctx, record, user.ID, files); err != nil {
			return err
		}

		if err := issue.NotifyFollowers(ctx, user, models.NotificationComment, "commented on this issue"); err != nil {
			return err
		}

		return event.Dispatch(ctx, events.IssueFeedChanged{WorkspaceID: workspace.ID, IssueID: issue.ID})
	})
	if err != nil {
		return web.Fail(err)
	}

	return respond(r, workspace, record, web.Created)
}

func Update(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.ViewIssue)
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
	user := r.User[models.User]()
	var removed []models.Attachment
	err = db.Transaction(r, func(ctx context.Context) error {
		// The lock keeps two edits from each keeping the other's files.
		if _, err := model.Query[models.Comment]().WhereEq("id", record.ID).LockForUpdate().First(ctx); err != nil {
			return err
		}
		current, err := model.Query[models.Attachment]().WhereEq("comment_id", record.ID).Get(ctx)
		if err != nil {
			return err
		}

		files := len(current)
		var added []uuid.UUID
		removed = nil
		if form.Attachments != nil {
			wanted := models.UploadIDs(*form.Attachments)
			files = len(wanted)
			for _, id := range wanted {
				if !slices.ContainsFunc(current, func(file models.Attachment) bool { return file.ID == id }) {
					added = append(added, id)
				}
			}
			for _, file := range current {
				if !slices.Contains(wanted, file.ID) {
					removed = append(removed, file)
				}
			}
		}

		if content == "" && files == 0 {
			return web.Errorf(http.StatusBadRequest, "A comment needs some text or a file")
		}
		if files > models.MaxAttachmentsPerComment {
			return web.Errorf(http.StatusBadRequest, "A comment can have up to %d files", models.MaxAttachmentsPerComment)
		}

		for _, file := range removed {
			if err := model.Delete(ctx, &file); err != nil {
				return err
			}
		}
		if err := claim(ctx, record, user.ID, added); err != nil {
			return err
		}

		if err := model.Update(ctx, &record, db.Values{"content": content}); err != nil {
			return err
		}

		return event.Dispatch(ctx, events.IssueFeedChanged{WorkspaceID: workspace.ID, IssueID: issue.ID})
	})
	if err != nil {
		return web.Fail(err)
	}
	models.DeleteAttachmentFiles(r, removed)

	return respond(r, workspace, record, web.JSON)
}

// Destroy deletes the comment and the replies under it, with their files.
func Destroy(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.ViewIssue)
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

	var files []models.Attachment
	err = db.Transaction(r, func(ctx context.Context) error {
		ids, err := model.Query[models.Comment]().WhereEq("parent_comment_id", record.ID).Pluck[uuid.UUID](ctx, "id")
		if err != nil {
			return err
		}
		files, err = model.Query[models.Attachment]().WhereIn("comment_id", append(ids, record.ID)).Get(ctx)
		if err != nil {
			return err
		}

		if err := model.Delete(ctx, &record); err != nil {
			return err
		}

		return event.Dispatch(ctx, events.IssueFeedChanged{WorkspaceID: workspace.ID, IssueID: issue.ID})
	})
	if err != nil {
		return web.Fail(err)
	}
	models.DeleteAttachmentFiles(r, files)

	return web.NoContent()
}

// claim puts the user's uploads on the comment.
func claim(ctx context.Context, record models.Comment, userID uuid.UUID, ids []uuid.UUID) error {
	claimed, err := models.ClaimUploads(ctx, record.IssueID, userID, &record.ID, ids)
	if err == nil && !claimed {
		err = web.Errorf(http.StatusBadRequest, "Invalid attachment")
	}

	return err
}

// find returns the comment in the route, if it's on this issue.
func find(r *web.Request, issue models.Issue) (models.Comment, error) {
	return model.Query[models.Comment]().WhereEq("issue_id", issue.ID).FromRoute(r, "comment")
}

func respond(r *web.Request, workspace models.Workspace, record models.Comment, with func(any) *web.Response) *web.Response {
	authorOf, err := models.Authors(r, []*uuid.UUID{record.CreatedByID})
	if err != nil {
		return web.Fail(err)
	}
	files, err := model.Query[models.Attachment]().WhereEq("comment_id", record.ID).OrderBy("created_at").OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return with(describe(record, authorOf, models.DescribeAttachments(workspace.ID, files)))
}
