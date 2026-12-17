// Package issuelists serves the paginated issue lists, over a team's issues, a
// project's and the user's own, and the counts of their groups.
package issuelists

import (
	"context"
	"slices"
	"strconv"
	"strings"

	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

// Team lists a page of a team's top-level issues.
func Team(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	search, err := teamSearch(r, &workspace, &team)
	if err != nil {
		return web.Fail(err)
	}

	return list(r, search)
}

func TeamSummary(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	search, err := teamSearch(r, &workspace, &team)
	if err != nil {
		return web.Fail(err)
	}

	return summarize(r, search)
}

// Project lists a page of a project's top-level issues.
func Project(r *web.Request) *web.Response {
	workspace, project, err := access.Project(r)
	if err != nil {
		return web.Fail(err)
	}

	search, err := projectSearch(r, &workspace, &project)
	if err != nil {
		return web.Fail(err)
	}

	return list(r, search)
}

func ProjectSummary(r *web.Request) *web.Response {
	workspace, project, err := access.Project(r)
	if err != nil {
		return web.Fail(err)
	}

	search, err := projectSearch(r, &workspace, &project)
	if err != nil {
		return web.Fail(err)
	}

	return summarize(r, search)
}

// Mine lists a page of the top-level issues assigned to the user.
func Mine(r *web.Request) *web.Response {
	workspace, role, err := access.WorkspaceQuery(r)
	if err != nil {
		return web.Fail(err)
	}

	search, err := mySearch(r, &workspace, role)
	if err != nil {
		return web.Fail(err)
	}

	return list(r, search)
}

func MineSummary(r *web.Request) *web.Response {
	workspace, role, err := access.WorkspaceQuery(r)
	if err != nil {
		return web.Fail(err)
	}

	search, err := mySearch(r, &workspace, role)
	if err != nil {
		return web.Fail(err)
	}

	return summarize(r, search)
}

func teamSearch(r *web.Request, workspace *models.Workspace, team *models.Team) (models.IssueSearch, error) {
	user := r.User[models.User]()
	role, err := workspace.RoleOf(r, user.ID)
	if err != nil {
		return models.IssueSearch{}, err
	}

	search, err := searchOf(r, r, workspace, user, role)
	search.TeamID = &team.ID

	return search, err
}

func projectSearch(r *web.Request, workspace *models.Workspace, project *models.Project) (models.IssueSearch, error) {
	user := r.User[models.User]()
	role, err := workspace.RoleOf(r, user.ID)
	if err != nil {
		return models.IssueSearch{}, err
	}

	search, err := searchOf(r, r, workspace, user, role)
	search.ProjectID = &project.ID

	return search, err
}

func mySearch(r *web.Request, workspace *models.Workspace, role models.WorkspaceRole) (models.IssueSearch, error) {
	user := r.User[models.User]()
	search, err := searchOf(r, r, workspace, user, role)
	search.AssigneeID = &user.ID

	return search, err
}

// searchOf reads the filters and search term from the query string. A filter is
// written field=in:a,b, or field=not:a,b to leave those values out.
func searchOf(ctx context.Context, r *web.Request, workspace *models.Workspace, user *models.User, role models.WorkspaceRole) (models.IssueSearch, error) {
	query := r.URL.Query()
	search := models.IssueSearch{WorkspaceID: workspace.ID, Term: query.Get("search")}

	var err error
	search.Visibility, err = workspace.VisibilityFor(ctx, user, role)
	if err != nil {
		return search, err
	}

	for _, field := range models.IssueFilterFields {
		raw := query.Get(field)
		body, not := strings.CutPrefix(raw, "not:")
		body = strings.TrimPrefix(body, "in:")

		var values []string
		for value := range strings.SplitSeq(body, ",") {
			if value != "" && !slices.Contains(values, value) {
				values = append(values, value)
			}
		}
		if len(values) > 0 {
			search.Filters = append(search.Filters, models.IssueFilter{Field: field, Not: not, Values: values})
		}
	}

	return search, nil
}

func list(r *web.Request, search models.IssueSearch) *web.Response {
	query := r.URL.Query()
	limit, _ := strconv.Atoi(query.Get("limit"))

	page, err := search.List(r, models.IssuePage{
		Sort:       query.Get("sort"),
		Descending: query.Get("dir") == "desc",
		Cursor:     query.Get("cursor"),
		Limit:      limit,
		Scheduled:  query.Get("scheduled") == "true",
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(page)
}

func summarize(r *web.Request, search models.IssueSearch) *web.Response {
	summary, err := search.Summarize(r, r.URL.Query().Get("groupBy"))
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(summary)
}
