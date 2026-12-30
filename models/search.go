package models

import (
	"context"
	"uuid"

	"go.laravel.com/db"
)

// searchLimit is how many results of each kind a search finds.
const searchLimit = 8

type SearchResult struct {
	Type     string     `json:"type"`
	ID       uuid.UUID  `json:"id"`
	TeamID   *uuid.UUID `json:"teamId"`
	IssueKey *string    `json:"issueKey"`
	Title    string     `json:"title"`
}

// Search finds the issues, projects, pages and sprints the user may see by
// their name, and issues by their key too. An exact match comes first, then
// what starts with the term, then the latest change.
func (w *Workspace) Search(ctx context.Context, user *User, term string) ([]SearchResult, error) {
	visibility, err := w.VisibilityOf(ctx, user)
	if err != nil {
		return nil, err
	}

	from := func(kind, title, key string) *db.Query {
		table := kind + "s"

		return db.Table(table).
			WhereEq(table+".workspace_id", w.ID).
			SelectRaw("'"+kind+"' as type").
			SelectRaw(table+".id as id").
			SelectRaw(table+".team_id as team_id").
			SelectRaw(title+" as title").
			OrderByRaw("lower("+key+") = lower(?) desc", term).
			OrderByRaw("starts_with(lower("+title+"), lower(?)) desc", term).
			OrderByDesc(table + ".updated_at").
			OrderBy(table + ".id").
			Limit(searchLimit)
	}
	named := func(kind, title string) *db.Query {
		return from(kind, title, title).
			SelectRaw("null::text as issue_key").
			WhereLike(title, containing(term), false)
	}

	issues := visibility.Scope(SearchIssues(from("issue", "issues.title", "issues.issue_key"), term)).
		SelectRaw("issues.issue_key as issue_key")
	projects := named("project", "projects.name")
	pages := visibility.ScopePages(named("page", "pages.title"))
	sprints := visibility.ScopeTeams(named("sprint", "sprints.title"), "sprints.team_id").
		WhereRaw(SprintNotHidden, user.ID, SprintDraft)

	results := []SearchResult{}
	for _, query := range []*db.Query{issues, projects, pages, sprints} {
		found, err := query.Get[SearchResult](ctx)
		if err != nil {
			return nil, err
		}
		results = append(results, found...)
	}

	return results, nil
}
