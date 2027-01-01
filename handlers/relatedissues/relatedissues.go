package relatedissues

import (
	"go.laravel.com/db"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

func SubIssues(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	return visible(r, &workspace, db.Table("issues").WhereEq("issues.parent_issue_id", issue.ID))
}

func BlockedBy(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	blockers := db.Table("issue_blocker").Select("blocked_by_issue_id").WhereEq("issue_id", issue.ID)

	return visible(r, &workspace, db.Table("issues").WhereIn("issues.id", blockers))
}

func Blocking(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	blocked := db.Table("issue_blocker").Select("issue_id").WhereEq("blocked_by_issue_id", issue.ID)

	return visible(r, &workspace, db.Table("issues").WhereIn("issues.id", blocked))
}

// DuplicateOf lists the issue's original, or nothing.
func DuplicateOf(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	original := db.Table("issues as duplicates").Select("duplicates.duplicate_of_id").WhereEq("duplicates.id", issue.ID)

	return visible(r, &workspace, db.Table("issues").WhereIn("issues.id", original))
}

func Duplicates(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	return visible(r, &workspace, db.Table("issues").WhereEq("issues.duplicate_of_id", issue.ID))
}

// visible answers with the issues of the query that the user may see: being
// allowed to see one issue says nothing about the ones linked to it.
func visible(r *web.Request, workspace *models.Workspace, query *db.Query) *web.Response {
	user := r.User[models.User]()
	role, err := workspace.RoleOf(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}
	visibility, err := workspace.VisibilityFor(r, user, role)
	if err != nil {
		return web.Fail(err)
	}

	issues, err := visibility.Scope(query).
		OrderBy("issues.created_at").
		OrderBy("issues.id").
		Get[models.Issue](r)
	if err != nil {
		return web.Fail(err)
	}

	described, err := models.DescribeIssues(r, issues, visibility)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described)
}
