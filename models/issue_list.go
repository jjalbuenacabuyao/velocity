package models

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"
)

// The paginated issue lists behind the list, board, table and timeline views,
// and the counts of their groups.

// Visibility is which of a workspace's issues a user may see: all of them for
// an admin, and otherwise those of the teams they're in. A reporter only sees
// the ones they created.
type Visibility struct {
	UserID        uuid.UUID
	All           bool
	Teams         []uuid.UUID
	ReporterTeams []uuid.UUID
}

// VisibilityFor reads what a user with this role in the workspace may see.
func (w *Workspace) VisibilityFor(ctx context.Context, user *User, role WorkspaceRole) (Visibility, error) {
	visibility := Visibility{UserID: user.ID, All: role == RoleAdmin}
	if visibility.All {
		return visibility, nil
	}

	teams, err := model.Related[UserTeam](user, "teams").WhereEq("teams.workspace_id", w.ID).Get(ctx)
	if err != nil {
		return visibility, err
	}
	for _, team := range teams {
		if team.Join.Role == TeamRoleReporter {
			visibility.ReporterTeams = append(visibility.ReporterTeams, team.ID)
		} else {
			visibility.Teams = append(visibility.Teams, team.ID)
		}
	}

	return visibility, nil
}

// Scope narrows a query on issues to the visible ones.
func (v Visibility) Scope(query *db.Query) *db.Query {
	if v.All {
		return query
	}

	// An empty WhereIn matches nothing, so someone in no team sees nothing.
	return query.WhereGroup(func(q *db.Query) *db.Query {
		return q.WhereIn("issues.team_id", v.Teams).OrWhereGroup(func(q *db.Query) *db.Query {
			return q.WhereIn("issues.team_id", v.ReporterTeams).WhereEq("issues.created_by_id", v.UserID)
		})
	})
}

// IssueFilter keeps the issues whose field has one of the values, or with Not,
// none of them.
type IssueFilter struct {
	Field  string
	Not    bool
	Values []string
}

// IssueFilterFields are the fields a list can be filtered by.
var IssueFilterFields = []string{
	"status", "priority", "assignee", "tag",
	"project", "sprint", "startDate", "dueDate", "quarter",
}

// IssueSearch describes the top-level issues a list or summary is over.
type IssueSearch struct {
	WorkspaceID uuid.UUID
	TeamID      *uuid.UUID
	ProjectID   *uuid.UUID
	AssigneeID  *uuid.UUID
	Visibility  Visibility
	Filters     []IssueFilter
	Term        string
}

func (s IssueSearch) query() *db.Query {
	query := db.Table("issues").
		WhereEq("issues.workspace_id", s.WorkspaceID).
		WhereNull("issues.parent_issue_id")
	if s.TeamID != nil {
		query = query.WhereEq("issues.team_id", *s.TeamID)
	}
	if s.ProjectID != nil {
		query = query.WhereEq("issues.project_id", *s.ProjectID)
	}
	if s.AssigneeID != nil {
		query = query.WhereEq("issues.assignee_id", *s.AssigneeID)
	}
	query = s.Visibility.Scope(query)

	for _, filter := range s.Filters {
		sql, args := filter.predicate()
		if sql == "" {
			continue
		}
		if filter.Not {
			sql = "not (" + sql + ")"
		}
		query = query.WhereRaw(sql, args...)
	}

	if s.Term != "" {
		query = SearchIssues(query, s.Term)
	}

	return query
}

// SearchIssues keeps the issues whose key or title contains the term.
func SearchIssues(query *db.Query, term string) *db.Query {
	pattern := "%" + strings.NewReplacer(`\`, `\\`, "%", `\%`, "_", `\_`).Replace(term) + "%"

	return query.WhereGroup(func(q *db.Query) *db.Query {
		return q.WhereLike("issues.issue_key", pattern, false).OrWhereLike("issues.title", pattern, false)
	})
}

// predicate is the filter as SQL, or "" if it asks for nothing.
func (f IssueFilter) predicate() (string, []any) {
	if len(f.Values) == 0 {
		return "", nil
	}
	in := []any{db.In(f.Values)}

	switch f.Field {
	case "status":
		return "issues.status_id::text in (?)", in
	case "priority":
		return "coalesce(issues.priority_level_id::text, 'none') in (?)", in
	case "assignee":
		return "coalesce(issues.assignee_id::text, 'none') in (?)", in
	case "project":
		return "coalesce(issues.project_id::text, 'none') in (?)", in
	case "sprint":
		return "coalesce(issues.sprint_id::text, 'none') in (?)", in
	case "tag":
		return tagPredicate(f.Values)
	case "startDate":
		return datePredicate("issues.start_date", f.Values)
	case "dueDate":
		return datePredicate("issues.due_date", f.Values)
	case "quarter":
		return quarterPredicate(f.Values)
	}

	return "", nil
}

const tagged = "exists (select 1 from issue_tag where issue_tag.issue_id = issues.id"

func tagPredicate(values []string) (string, []any) {
	var tags []string
	var clauses []string
	var args []any
	for _, value := range values {
		if value == "none" {
			clauses = append(clauses, "not "+tagged+")")
		} else {
			tags = append(tags, value)
		}
	}
	if len(tags) > 0 {
		clauses = append(clauses, tagged+" and issue_tag.tag_id::text in (?))")
		args = append(args, db.In(tags))
	}

	return strings.Join(clauses, " or "), args
}

// The last day of the current week, which starts on Monday.
const weekEnd = "(date_trunc('week', current_date) + interval '6 days')::date"

func datePredicate(column string, values []string) (string, []any) {
	day := column + "::date"
	var clauses []string
	var args []any
	add := func(clause string) {
		clauses = append(clauses, "("+column+" is not null and "+clause+")")
	}

	for _, value := range values {
		switch value {
		case "date:none":
			clauses = append(clauses, column+" is null")
		case "date:overdue":
			add(day + " < current_date")
		case "date:today":
			add(day + " = current_date")
		case "date:week":
			add(day + " > current_date and " + day + " <= " + weekEnd)
		case "date:later":
			add(day + " > " + weekEnd)
		default:
			span, ok := strings.CutPrefix(value, "range:")
			from, to, split := strings.Cut(span, "..")
			if ok && split && isDay(from) && isDay(to) {
				add(day + " >= ?::date and " + day + " <= ?::date")
				args = append(args, from, to)
			}
		}
	}

	return strings.Join(clauses, " or "), args
}

func isDay(value string) bool {
	_, err := time.Parse(time.DateOnly, value)

	return err == nil
}

func quarterPredicate(values []string) (string, []any) {
	var quarters []string
	for _, value := range values {
		if quarter := strings.TrimPrefix(value, "quarter:"); quarter != "" {
			quarters = append(quarters, quarter)
		}
	}
	if len(quarters) == 0 {
		return "", nil
	}

	return "issues.due_date is not null and " +
			"(to_char(issues.due_date, 'YYYY') || '-Q' || extract(quarter from issues.due_date)::text) in (?)",
		[]any{db.In(quarters)}
}

// issueSort is how a list can be ordered.
type issueSort struct {
	// expr is the SQL sorted by. Text is compared byte by byte, as the client
	// compares the order keys it generates.
	expr string
	// cast reads a cursor's value back as expr's type.
	cast string
	// valid checks a cursor's value before the database sees it.
	valid    func(string) bool
	joins    func(*db.Query) *db.Query
	nullable bool
}

func isTimestamp(value string) bool {
	_, err := time.Parse("2006-01-02 15:04:05.999999999", value)

	return err == nil
}

func isInt(value string) bool {
	_, err := strconv.Atoi(value)

	return err == nil
}

var issueSorts = map[string]issueSort{
	"manual":  {expr: `issues.sort_order collate "C"`},
	"created": {expr: "issues.created_at", cast: "::timestamp", valid: isTimestamp},
	"updated": {expr: "issues.updated_at", cast: "::timestamp", valid: isTimestamp},
	"title":   {expr: "lower(issues.title)"},
	"status": {
		expr: `(lpad(statuses.status_type::text, 2, '0') || '|' || statuses.sort_order) collate "C"`,
		joins: func(q *db.Query) *db.Query {
			return q.LeftJoin("statuses", "statuses.id", "=", "issues.status_id")
		},
	},
	"priority": {
		expr: `priority_levels.sort_order collate "C"`,
		joins: func(q *db.Query) *db.Query {
			return q.LeftJoin("priority_levels", "priority_levels.id", "=", "issues.priority_level_id")
		},
		nullable: true,
	},
	"assignee": {
		expr: `lower(coalesce(nullif(trim(users.first_name || ' ' || users.last_name), ''), users.email))`,
		joins: func(q *db.Query) *db.Query {
			return q.LeftJoin("users", "users.id", "=", "issues.assignee_id")
		},
		nullable: true,
	},
	"startDate":   {expr: "issues.start_date", cast: "::timestamp", valid: isTimestamp, nullable: true},
	"dueDate":     {expr: "issues.due_date", cast: "::timestamp", valid: isTimestamp, nullable: true},
	"storyPoints": {expr: "issues.story_points", cast: "::int", valid: isInt, nullable: true},
}

// issueCursor marks the last issue of a page.
type issueCursor struct {
	Value *string   `json:"v"`
	ID    uuid.UUID `json:"id"`
}

func (c issueCursor) String() string {
	raw, _ := json.Marshal(c)

	return base64.RawURLEncoding.EncodeToString(raw)
}

func readCursor(token string, sort issueSort) (*issueCursor, error) {
	if token == "" {
		return nil, nil
	}

	var cursor issueCursor
	raw, err := base64.RawURLEncoding.DecodeString(token)
	if err == nil {
		err = json.Unmarshal(raw, &cursor)
	}
	if err != nil || (cursor.Value != nil && sort.valid != nil && !sort.valid(*cursor.Value)) {
		return nil, web.Errorf(http.StatusBadRequest, "Invalid cursor")
	}

	return &cursor, nil
}

// after keeps the issues that sort behind the cursor's.
func (s issueSort) after(query *db.Query, cursor *issueCursor, descending bool) *db.Query {
	if cursor == nil {
		return query
	}
	if cursor.Value == nil {
		// Only the issues without a value are left.
		return query.WhereRaw(s.expr+" is null and issues.id > ?", cursor.ID)
	}

	operator := ">"
	if descending {
		operator = "<"
	}
	value := "?" + s.cast
	sql := s.expr + " " + operator + " " + value +
		" or (" + s.expr + " = " + value + " and issues.id > ?)"
	if s.nullable {
		sql += " or " + s.expr + " is null"
	}

	return query.WhereRaw(sql, *cursor.Value, *cursor.Value, cursor.ID)
}

// IssuePage says which page of a search to read, and in what order.
type IssuePage struct {
	Sort       string
	Descending bool
	Cursor     string
	Limit      int
	// Scheduled keeps only the issues with a start or due date.
	Scheduled bool
}

type IssueList struct {
	Items      []IssueDetails `json:"items"`
	NextCursor *string        `json:"nextCursor"`
}

// List reads one page of the issues. An unknown sort falls back to the date
// they were created.
func (s IssueSearch) List(ctx context.Context, page IssuePage) (IssueList, error) {
	list := IssueList{Items: []IssueDetails{}}

	sort, ok := issueSorts[page.Sort]
	if !ok {
		sort = issueSorts["created"]
	}
	cursor, err := readCursor(page.Cursor, sort)
	if err != nil {
		return list, err
	}
	limit := page.Limit
	if limit <= 0 {
		limit = 50
	}
	limit = min(limit, 100)

	query := s.query()
	if sort.joins != nil {
		query = sort.joins(query)
	}
	if page.Scheduled {
		query = query.WhereRaw("issues.start_date is not null or issues.due_date is not null")
	}
	query = sort.after(query, cursor, page.Descending)

	order := sort.expr + " asc"
	if page.Descending {
		order = sort.expr + " desc"
	}
	if sort.nullable {
		order += " nulls last"
	}

	type row struct {
		ID        uuid.UUID
		SortValue *string
	}
	rows, err := query.
		Select("issues.id").
		SelectRaw("(" + sort.expr + ")::text as sort_value").
		OrderByRaw(order).
		OrderBy("issues.id").
		Limit(limit + 1).
		Get[row](ctx)
	if err != nil {
		return list, err
	}

	if len(rows) > limit {
		rows = rows[:limit]
		last := rows[limit-1]
		next := issueCursor{Value: last.SortValue, ID: last.ID}.String()
		list.NextCursor = &next
	}
	if len(rows) == 0 {
		return list, nil
	}

	ids := make([]uuid.UUID, len(rows))
	for i, row := range rows {
		ids[i] = row.ID
	}
	found, err := model.Query[Issue]().WhereIn("id", ids).Get(ctx)
	if err != nil {
		return list, err
	}

	byID := make(map[uuid.UUID]Issue, len(found))
	for _, issue := range found {
		byID[issue.ID] = issue
	}
	issues := make([]Issue, 0, len(rows))
	for _, id := range ids {
		if issue, ok := byID[id]; ok {
			issues = append(issues, issue)
		}
	}

	list.Items, err = DescribeIssues(ctx, issues)

	return list, err
}

type IssueGroupCount struct {
	GroupKey string `json:"groupKey"`
	Count    int64  `json:"count"`
}

type IssueSummary struct {
	Groups         []IssueGroupCount `json:"groups"`
	Total          int64             `json:"total"`
	StoryPointsSum int64             `json:"storyPointsSum"`
}

// issueGroups are the SQL for the group an issue is in.
var issueGroups = map[string]string{
	"status":    "issues.status_id::text",
	"priority":  "coalesce(issues.priority_level_id::text, 'none')",
	"assignee":  "coalesce(issues.assignee_id::text, 'none')",
	"project":   "coalesce(issues.project_id::text, 'none')",
	"sprint":    "coalesce(issues.sprint_id::text, 'none')",
	"dueDate":   dateBucket("issues.due_date"),
	"startDate": dateBucket("issues.start_date"),
}

func dateBucket(column string) string {
	day := column + "::date"

	return "case when " + column + " is null then 'date:none'" +
		" when " + day + " < current_date then 'date:overdue'" +
		" when " + day + " = current_date then 'date:today'" +
		" when " + day + " <= " + weekEnd + " then 'date:week'" +
		" else 'date:later' end"
}

// Summarize counts the issues, in total and in each group of the grouping. An
// issue with several tags is in each of their groups.
func (s IssueSearch) Summarize(ctx context.Context, grouping string) (IssueSummary, error) {
	summary := IssueSummary{Groups: []IssueGroupCount{}}

	type totals struct {
		Total          int64
		StoryPointsSum int64
	}
	total, err := s.query().
		SelectRaw("count(*) as total").
		SelectRaw("coalesce(sum(issues.story_points), 0) as story_points_sum").
		First[totals](ctx)
	if err != nil {
		return summary, err
	}
	summary.Total, summary.StoryPointsSum = total.Total, total.StoryPointsSum

	query := s.query()
	expr, ok := issueGroups[grouping]
	if grouping == "tag" {
		query = query.Join("issue_tag", "issue_tag.issue_id", "=", "issues.id")
		expr, ok = "issue_tag.tag_id::text", true
	}
	if !ok {
		return summary, nil
	}

	groups, err := query.
		SelectRaw(expr + " as group_key").
		SelectRaw("count(*) as count").
		GroupBy("group_key").
		Get[IssueGroupCount](ctx)
	if err != nil {
		return summary, err
	}
	summary.Groups = append(summary.Groups, groups...)

	if grouping == "tag" {
		untagged, err := s.query().WhereRaw("not " + tagged + ")").Count(ctx)
		if err != nil {
			return summary, err
		}
		if untagged > 0 {
			summary.Groups = append(summary.Groups, IssueGroupCount{GroupKey: "none", Count: int64(untagged)})
		}
	}

	return summary, nil
}
