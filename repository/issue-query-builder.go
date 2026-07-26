package repo

import (
	"encoding/base64"
	"encoding/json"
	"strings"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

// IssueScope selects the surface (team / project / my-issues) and carries the
// visibility predicate (built by helpers.IssueVisibility.Predicate, passed as
// raw SQL to avoid a repo->helpers import cycle).
type IssueScope struct {
	WorkspaceID    uuid.UUID
	TeamID         *uuid.UUID
	ProjectID      *uuid.UUID
	AssigneeID     *uuid.UUID
	VisibilitySQL  string
	VisibilityArgs []any
}

// IssueFilterSpec mirrors the client IssueFilter ({field, operator, values}).
type IssueFilterSpec struct {
	Field    string // status|priority|assignee|tag|project|sprint|startDate|dueDate|quarter
	Operator string // is|isNot
	Values   []string
}

// IssueCursor is the decoded keyset cursor: the last row's sort value (nil once
// inside the NULLS-LAST block) plus its id tiebreaker.
type IssueCursor struct {
	Value *string
	ID    uuid.UUID
}

type IssueListParams struct {
	Scope     IssueScope
	Filters   []IssueFilterSpec
	Search    string
	SortField string
	SortDir   string // asc|desc
	Cursor    *IssueCursor
	Limit     int
	// Scheduled restricts the result to issues that have a start or due date
	// (start_date IS NOT NULL OR due_date IS NOT NULL). The gantt sets this so
	// it fetches only issues it can plot, instead of draining every page and
	// filtering client-side. The filter vocabulary can't express this OR across
	// two columns (filter specs are AND-combined), hence the dedicated flag.
	Scheduled bool
}

type IssueSummaryParams struct {
	Scope   IssueScope
	Filters []IssueFilterSpec
	Search  string
	GroupBy string
}

type IssueListResult struct {
	Items      []models.Issue `json:"items"`
	NextCursor *string        `json:"nextCursor"`
}

type IssueGroupCount struct {
	GroupKey string `json:"groupKey"`
	Count    int64  `json:"count"`
}

type IssueSummary struct {
	Groups          []IssueGroupCount `json:"groups"`
	Total           int64             `json:"total"`
	StoryPointsSum  int64             `json:"storyPointsSum"`
}

// EncodeCursor renders a keyset cursor as an opaque base64url token.
func EncodeCursor(value *string, id uuid.UUID) string {
	payload := struct {
		V  *string `json:"v"`
		ID string  `json:"id"`
	}{V: value, ID: id.String()}
	raw, _ := json.Marshal(payload)
	return base64.RawURLEncoding.EncodeToString(raw)
}

// DecodeCursor parses a token produced by EncodeCursor. An empty token yields a
// nil cursor (first page). A malformed token returns an error.
func DecodeCursor(token string) (*IssueCursor, error) {
	if token == "" {
		return nil, nil
	}
	raw, err := base64.RawURLEncoding.DecodeString(token)
	if err != nil {
		return nil, err
	}
	var payload struct {
		V  *string `json:"v"`
		ID string  `json:"id"`
	}
	if err := json.Unmarshal(raw, &payload); err != nil {
		return nil, err
	}
	id, err := uuid.Parse(payload.ID)
	if err != nil {
		return nil, err
	}
	return &IssueCursor{Value: payload.V, ID: id}, nil
}

// applyScope adds the workspace/parent/surface predicates and the visibility
// clause. Callers start the chain with .Model(&models.Issue{}) so GORM applies
// the issues table name and the deleted_at soft-delete scope automatically.
func applyScope(q *gorm.DB, scope IssueScope) *gorm.DB {
	q = q.Where("issues.workspace_id = ? AND issues.parent_issue_id IS NULL", scope.WorkspaceID)
	if scope.TeamID != nil {
		q = q.Where("issues.team_id = ?", *scope.TeamID)
	}
	if scope.ProjectID != nil {
		q = q.Where("issues.project_id = ?", *scope.ProjectID)
	}
	if scope.AssigneeID != nil {
		q = q.Where("issues.assignee_id = ?", *scope.AssigneeID)
	}
	if scope.VisibilitySQL != "" {
		q = q.Where(scope.VisibilitySQL, scope.VisibilityArgs...)
	}
	return q
}

// applyFilters and applySearch translate the client's filter vocabulary into
// SQL. Every predicate is kept total (never NULL) — fk fields coalesce NULL to
// 'none', date/quarter predicates guard `col IS NOT NULL` — so that `isNot`
// (NOT P) matches the client's `!matches`, which keeps NULL rows for a non-null
// exclusion.
func applyFilters(q *gorm.DB, filters []IssueFilterSpec) *gorm.DB {
	for _, spec := range filters {
		if len(spec.Values) == 0 {
			continue
		}
		sql, args := filterPredicate(spec)
		if sql == "" {
			continue
		}
		if spec.Operator == "isNot" {
			sql = "NOT (" + sql + ")"
		}
		q = q.Where(sql, args...)
	}
	return q
}

func filterPredicate(spec IssueFilterSpec) (string, []any) {
	switch spec.Field {
	case "status":
		return "issues.status_id::text IN ?", []any{spec.Values}
	case "priority":
		return "COALESCE(issues.priority_level_id::text, 'none') IN ?", []any{spec.Values}
	case "assignee":
		return "COALESCE(issues.assignee_id::text, 'none') IN ?", []any{spec.Values}
	case "project":
		return "COALESCE(issues.project_id::text, 'none') IN ?", []any{spec.Values}
	case "sprint":
		return "COALESCE(issues.sprint_id::text, 'none') IN ?", []any{spec.Values}
	case "tag":
		return tagPredicate(spec.Values)
	case "startDate":
		return datePredicate("issues.start_date", spec.Values)
	case "dueDate":
		return datePredicate("issues.due_date", spec.Values)
	case "quarter":
		return quarterPredicate(spec.Values)
	}
	return "", nil
}

func tagPredicate(values []string) (string, []any) {
	var realTags []string
	hasNone := false
	for _, v := range values {
		if v == "none" {
			hasNone = true
		} else {
			realTags = append(realTags, v)
		}
	}

	var clauses []string
	var args []any
	if len(realTags) > 0 {
		clauses = append(clauses, "EXISTS (SELECT 1 FROM issue_tag it WHERE it.issue_id = issues.id AND it.tag_id::text IN ?)")
		args = append(args, realTags)
	}
	if hasNone {
		clauses = append(clauses, "NOT EXISTS (SELECT 1 FROM issue_tag it WHERE it.issue_id = issues.id)")
	}
	if len(clauses) == 0 {
		return "", nil
	}
	return "(" + strings.Join(clauses, " OR ") + ")", args
}

// datePredicate handles the `date:<bucket>` and `range:<from>..<to>` tokens for
// a start/due date column. Bucket boundaries use CURRENT_DATE (in the DB
// connection timezone) and an ISO week (Monday-start), matching the client.
func datePredicate(col string, values []string) (string, []any) {
	weekEnd := "(date_trunc('week', CURRENT_DATE) + interval '6 days')::date"
	var clauses []string
	var args []any
	for _, v := range values {
		switch {
		case v == "date:none":
			clauses = append(clauses, col+" IS NULL")
		case v == "date:overdue":
			clauses = append(clauses, "("+col+" IS NOT NULL AND "+col+"::date < CURRENT_DATE)")
		case v == "date:today":
			clauses = append(clauses, "("+col+" IS NOT NULL AND "+col+"::date = CURRENT_DATE)")
		case v == "date:week":
			clauses = append(clauses, "("+col+" IS NOT NULL AND "+col+"::date > CURRENT_DATE AND "+col+"::date <= "+weekEnd+")")
		case v == "date:later":
			clauses = append(clauses, "("+col+" IS NOT NULL AND "+col+"::date > "+weekEnd+")")
		case strings.HasPrefix(v, "range:"):
			from, to, ok := parseRangeToken(v)
			if !ok {
				continue
			}
			clauses = append(clauses, "("+col+" IS NOT NULL AND "+col+"::date >= ?::date AND "+col+"::date <= ?::date)")
			args = append(args, from, to)
		}
	}
	if len(clauses) == 0 {
		return "", nil
	}
	return "(" + strings.Join(clauses, " OR ") + ")", args
}

func parseRangeToken(token string) (from string, to string, ok bool) {
	body := strings.TrimPrefix(token, "range:")
	parts := strings.SplitN(body, "..", 2)
	if len(parts) != 2 || parts[0] == "" || parts[1] == "" {
		return "", "", false
	}
	return parts[0], parts[1], true
}

// quarterPredicate matches due_date against `quarter:YYYY-Qn` tokens.
func quarterPredicate(values []string) (string, []any) {
	var quarters []string
	for _, v := range values {
		q := strings.TrimPrefix(v, "quarter:")
		if q != "" {
			quarters = append(quarters, q)
		}
	}
	if len(quarters) == 0 {
		return "", nil
	}
	expr := "(to_char(issues.due_date, 'YYYY') || '-Q' || extract(quarter from issues.due_date)::text)"
	return "(issues.due_date IS NOT NULL AND " + expr + " IN ?)", []any{quarters}
}

func applySearch(q *gorm.DB, term string) *gorm.DB {
	if term == "" {
		return q
	}
	pattern := "%" + escapeLike(term) + "%"
	return q.Where("(issues.issue_key ILIKE ? OR issues.title ILIKE ?)", pattern, pattern)
}
