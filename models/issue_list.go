package models

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"
)

// Visibility is which of a workspace's issues a user may see: all of them for
// an admin, and otherwise those of the teams they're in. A reporter only sees
// the ones they created.
type Visibility struct {
	UserID        uuid.UUID
	All           bool
	Teams         []uuid.UUID
	ReporterTeams []uuid.UUID
}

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

// VisibilityOf is VisibilityFor with the role the user has in the workspace.
func (w *Workspace) VisibilityOf(ctx context.Context, user *User) (Visibility, error) {
	role, err := w.RoleOf(ctx, user.ID)
	if err != nil {
		return Visibility{}, err
	}

	return w.VisibilityFor(ctx, user, role)
}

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

// ScopePages keeps the workspace's own pages, and those of the user's teams.
func (v Visibility) ScopePages(query *db.Query) *db.Query {
	if v.All {
		return query
	}

	return query.WhereGroup(func(q *db.Query) *db.Query {
		return q.WhereNull("pages.team_id").OrWhereGroup(func(q *db.Query) *db.Query {
			return v.ScopeTeams(q, "pages.team_id")
		})
	})
}

// ScopeTeams keeps the rows whose column names one of the user's teams.
func (v Visibility) ScopeTeams(query *db.Query, column string) *db.Query {
	if v.All {
		return query
	}

	return query.WhereIn(column, slices.Concat(v.Teams, v.ReporterTeams))
}

type IssueFilter struct {
	Field  string
	Not    bool
	Values []string
}

var IssueFilterFields = []string{
	"status", "priority", "assignee", "tag", "team",
	"project", "milestone", "sprint", "startDate", "dueDate", "quarter",
	"customField",
}

type IssueSearch struct {
	WorkspaceID uuid.UUID
	TeamID      *uuid.UUID
	ProjectID   *uuid.UUID
	AssigneeID  *uuid.UUID
	Visibility  Visibility
	Filters     []IssueFilter
	Term        string
	// SubIssues takes in sub-issues as well as the top-level issues.
	SubIssues bool
	// Today is the reader's date, YYYY-MM-DD, which the date filters and groups
	// go by. When empty, the database's date is used.
	Today string
}

func (s IssueSearch) query() *db.Query {
	query := db.Table("issues").WhereEq("issues.workspace_id", s.WorkspaceID)
	if !s.SubIssues {
		query = query.WhereNull("issues.parent_issue_id")
	}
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
		sql, args := filter.predicate(s.Visibility.UserID, s.today())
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

// containing is the LIKE pattern for text that has the term in it.
func containing(term string) string {
	return "%" + strings.NewReplacer(`\`, `\\`, "%", `\%`, "_", `\_`).Replace(term) + "%"
}

func SearchIssues(query *db.Query, term string) *db.Query {
	pattern := containing(term)

	return query.WhereGroup(func(q *db.Query) *db.Query {
		return q.WhereLike("issues.issue_key", pattern, false).OrWhereLike("issues.title", pattern, false)
	})
}

func (s IssueSearch) today() string {
	if isDay(s.Today) {
		return s.Today
	}

	return ""
}

func (f IssueFilter) predicate(viewer uuid.UUID, today string) (string, []any) {
	if len(f.Values) == 0 {
		return "", nil
	}
	in := []any{db.In(f.Values)}

	switch f.Field {
	case "status":
		return "issues.status_id::text in (?)", in
	case "team":
		return "issues.team_id::text in (?)", in
	case "priority":
		return "coalesce(issues.priority_level_id::text, 'none') in (?)", in
	case "assignee":
		return "coalesce(issues.assignee_id::text, 'none') in (?)", in
	case "project":
		return "coalesce(issues.project_id::text, 'none') in (?)", in
	case "milestone":
		return "coalesce(issues.milestone_id::text, 'none') in (?)", in
	case "sprint":
		return sprintPredicate(f.Values, viewer)
	case "customField":
		return customFieldPredicate(f.Values)
	case "tag":
		return tagPredicate(f.Values)
	case "startDate":
		return datePredicate("issues.start_date", f.Values, today)
	case "dueDate":
		return datePredicate("issues.due_date", f.Values, today)
	case "quarter":
		return quarterPredicate(f.Values)
	}

	return "", nil
}

// The viewer is shown no sprint for an issue in someone else's draft, so "none"
// takes those in too, as grouping does. "unplanned" leaves them out: planning
// from them would empty a draft behind its owner's back. "drafted" is only them.
func sprintPredicate(values []string, viewer uuid.UUID) (string, []any) {
	sql := "coalesce(issues.sprint_id::text, 'none') in (?)"
	args := []any{db.In(values)}
	const noneShown = "not exists (select 1 from sprints where sprints.id = issues.sprint_id and (" + SprintNotHidden + "))"
	if slices.Contains(values, "none") {
		sql += " or " + noneShown
		args = append(args, viewer, SprintDraft)
	}
	if slices.Contains(values, "drafted") {
		sql += " or (issues.sprint_id is not null and " + noneShown + ")"
		args = append(args, viewer, SprintDraft)
	}
	if slices.Contains(values, "unplanned") {
		sql += " or issues.sprint_id is null"
	}

	return sql, args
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

// customFieldPredicate takes values written field:value, where the value is
// "none" for an issue that has none. An issue has to match each of the fields,
// by any one of the field's values.
func customFieldPredicate(values []string) (string, []any) {
	var fields []string
	wanted := map[string][]string{}
	for _, value := range values {
		field, value, ok := strings.Cut(value, ":")
		if !ok {
			continue
		}
		if _, seen := wanted[field]; !seen {
			fields = append(fields, field)
		}
		wanted[field] = append(wanted[field], value)
	}

	const given = "exists (select 1 from custom_field_values given" +
		" where given.issue_id = issues.id and given.custom_field_id::text = ?"
	var clauses []string
	var args []any
	for _, field := range fields {
		clause := given + " and coalesce(given.option_id::text, given.value) in (?))"
		args = append(args, field, db.In(wanted[field]))
		if slices.Contains(wanted[field], "none") {
			clause += " or not " + given + ")"
			args = append(args, field)
		}
		clauses = append(clauses, "("+clause+")")
	}

	return strings.Join(clauses, " and "), args
}

// calendar is the SQL for today and for the last day of its week, which starts
// on Monday, with the arguments each takes.
func calendar(today string) (string, []any, string, []any) {
	if today == "" {
		return "current_date", nil, "(date_trunc('week', current_date) + interval '6 days')::date", nil
	}

	return "?::date", []any{today}, "(date_trunc('week', ?::date) + interval '6 days')::date", []any{today}
}

func datePredicate(column string, values []string, today string) (string, []any) {
	day := column + "::date"
	now, nowArgs, weekEnd, weekEndArgs := calendar(today)
	var clauses []string
	var args []any
	add := func(clause string, clauseArgs ...[]any) {
		clauses = append(clauses, "("+column+" is not null and "+clause+")")
		args = append(args, slices.Concat(clauseArgs...)...)
	}

	for _, value := range values {
		switch value {
		case "date:none":
			clauses = append(clauses, column+" is null")
		case "date:overdue":
			add(day+" < "+now, nowArgs)
		case "date:today":
			add(day+" = "+now, nowArgs)
		case "date:week":
			add(day+" > "+now+" and "+day+" <= "+weekEnd, nowArgs, weekEndArgs)
		case "date:later":
			add(day+" > "+weekEnd, weekEndArgs)
		default:
			span, ok := strings.CutPrefix(value, "range:")
			from, to, split := strings.Cut(span, "..")
			if ok && split && isDay(from) && isDay(to) {
				add(day+" >= ?::date and "+day+" <= ?::date", []any{from, to})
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

type issueSort struct {
	// expr is the SQL sorted by. Text is compared byte by byte, as the client
	// compares the order keys it generates.
	expr     string
	cast     string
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

func (s issueSort) after(query *db.Query, cursor *issueCursor, descending bool) *db.Query {
	if cursor == nil {
		return query
	}
	if cursor.Value == nil {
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

type IssuePage struct {
	Sort       string
	Descending bool
	Cursor     string
	Limit      int
	Scheduled  bool
	// From and To, both YYYY-MM-DD, keep the issues that are under way on any
	// of the days between them. An issue with one date is only on that day.
	From string
	To   string
	// Unscheduled keeps the issues that Summarize counts as such.
	Unscheduled bool
}

// unscheduled is an issue that still needs its dates. One that is finished
// without them no longer does.
var unscheduled = fmt.Sprintf("issues.start_date is null and issues.due_date is null"+
	" and exists (select 1 from statuses where statuses.id = issues.status_id and statuses.status_type in (%d, %d))",
	StatusBacklog, StatusInProgress)

type IssueList struct {
	Items      []IssueDetails `json:"items"`
	NextCursor *string        `json:"nextCursor"`
}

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
	if isDay(page.From) && isDay(page.To) {
		// greatest() passes over nulls, and takes an issue due before it starts
		// as being on the day it starts.
		query = query.WhereRaw("coalesce(issues.start_date, issues.due_date)::date <= ?::date"+
			" and greatest(issues.start_date, issues.due_date)::date >= ?::date", page.To, page.From)
	}
	if page.Unscheduled {
		query = query.WhereRaw(unscheduled)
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

	list.Items, err = DescribeIssues(ctx, issues, s.Visibility)

	return list, err
}

type IssueGroupCount struct {
	GroupKey       string `json:"groupKey"`
	Count          int64  `json:"count"`
	StoryPointsSum int64  `json:"storyPointsSum"`
	Unestimated    int64  `json:"unestimated"`
}

type IssueSummary struct {
	Groups         []IssueGroupCount `json:"groups"`
	Total          int64             `json:"total"`
	StoryPointsSum int64             `json:"storyPointsSum"`
	Unestimated    int64             `json:"unestimated"`
	Unscheduled    int64             `json:"unscheduled"`
}

var issueGroups = map[string]string{
	"status":   "issues.status_id::text",
	"team":     "issues.team_id::text",
	"priority": "coalesce(issues.priority_level_id::text, 'none')",
	"assignee": "coalesce(issues.assignee_id::text, 'none')",
	"project":  "coalesce(issues.project_id::text, 'none')",
	"sprint":   "coalesce(issues.sprint_id::text, 'none')",
}

var dateGroups = map[string]string{
	"dueDate":   "issues.due_date",
	"startDate": "issues.start_date",
}

func dateBucket(column, today string) (string, []any) {
	day := column + "::date"
	now, nowArgs, weekEnd, weekEndArgs := calendar(today)

	return "case when " + column + " is null then 'date:none'" +
			" when " + day + " < " + now + " then 'date:overdue'" +
			" when " + day + " = " + now + " then 'date:today'" +
			" when " + day + " <= " + weekEnd + " then 'date:week'" +
			" else 'date:later' end",
		slices.Concat(nowArgs, nowArgs, weekEndArgs)
}

func countIssues(query *db.Query) *db.Query {
	return query.
		SelectRaw("count(*) as count").
		SelectRaw("coalesce(sum(issues.story_points), 0) as story_points_sum").
		SelectRaw("coalesce(sum(case when issues.story_points is null then 1 else 0 end), 0) as unestimated")
}

// Summarize counts the issues and their points, in total and in each group of
// the grouping. An issue with several tags is in each of their groups.
func (s IssueSearch) Summarize(ctx context.Context, grouping string) (IssueSummary, error) {
	summary := IssueSummary{Groups: []IssueGroupCount{}}

	type totals struct {
		Count          int64
		StoryPointsSum int64
		Unestimated    int64
		Unscheduled    int64
	}
	total, err := countIssues(s.query()).
		SelectRaw("count(*) filter (where " + unscheduled + ") as unscheduled").
		First[totals](ctx)
	if err != nil {
		return summary, err
	}
	summary.Total, summary.StoryPointsSum = total.Count, total.StoryPointsSum
	summary.Unestimated, summary.Unscheduled = total.Unestimated, total.Unscheduled

	query := s.query()
	expr, ok := issueGroups[grouping]
	var args []any
	if column, dated := dateGroups[grouping]; dated {
		expr, args = dateBucket(column, s.today())
		ok = true
	}
	if grouping == "tag" {
		query = query.Join("issue_tag", "issue_tag.issue_id", "=", "issues.id")
		expr, ok = "issue_tag.tag_id::text", true
	}
	if !ok {
		return summary, nil
	}

	groups, err := countIssues(query.SelectRaw(expr+" as group_key", args...)).
		GroupBy("group_key").
		Get[IssueGroupCount](ctx)
	if err != nil {
		return summary, err
	}
	summary.Groups = append(summary.Groups, groups...)

	if grouping == "tag" {
		untagged, err := countIssues(s.query().WhereRaw("not " + tagged + ")")).
			SelectRaw("'none' as group_key").
			First[IssueGroupCount](ctx)
		if err != nil {
			return summary, err
		}
		if untagged.Count > 0 {
			summary.Groups = append(summary.Groups, untagged)
		}
	}

	return summary, nil
}
