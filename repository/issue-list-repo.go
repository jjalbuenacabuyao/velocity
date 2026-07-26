package repo

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

// sortPlan describes how one sort field maps to SQL: the raw key expression,
// an optional collation (COLLATE "C" for the byte-wise `order` fields, matching
// the client's compareOrder), an optional param cast for keyset comparisons on
// non-text columns, any joins the key needs, and whether the column is nullable
// (NULLS LAST). The client's compare semantics are mirrored: order-type keys
// use COLLATE "C"; name/title keys use lower() to approximate localeCompare's
// base sensitivity; status sorts by status_type then order via a fixed-width
// composite so a single cursor value suffices.
type sortPlan struct {
	baseExpr string
	collate  string
	cast     string
	joins    []string
	nullable bool
}

func buildSortPlan(field string) (sortPlan, bool) {
	switch field {
	case "manual":
		return sortPlan{baseExpr: `issues."order"`, collate: ` COLLATE "C"`}, true
	case "created":
		return sortPlan{baseExpr: "issues.created_at", cast: "::timestamptz"}, true
	case "updated":
		return sortPlan{baseExpr: "issues.updated_at", cast: "::timestamptz"}, true
	case "title":
		return sortPlan{baseExpr: "lower(issues.title)"}, true
	case "status":
		return sortPlan{
			baseExpr: `(lpad(s.status_type::text, 2, '0') || '|' || s."order")`,
			collate:  ` COLLATE "C"`,
			joins:    []string{`LEFT JOIN statuses s ON s.id = issues.status_id AND s.deleted_at IS NULL`},
		}, true
	case "priority":
		return sortPlan{
			baseExpr: `p."order"`,
			collate:  ` COLLATE "C"`,
			joins:    []string{`LEFT JOIN priority_levels p ON p.id = issues.priority_level_id AND p.deleted_at IS NULL`},
			nullable: true,
		}, true
	case "assignee":
		return sortPlan{
			baseExpr: `lower(COALESCE(NULLIF(TRIM(u.first_name || ' ' || u.last_name), ''), u.email))`,
			joins:    []string{`LEFT JOIN users u ON u.id = issues.assignee_id AND u.deleted_at IS NULL`},
			nullable: true,
		}, true
	case "startDate":
		return sortPlan{baseExpr: "issues.start_date", cast: "::timestamptz", nullable: true}, true
	case "dueDate":
		return sortPlan{baseExpr: "issues.due_date", cast: "::timestamptz", nullable: true}, true
	case "storyPoints":
		return sortPlan{baseExpr: "issues.story_points", cast: "::int", nullable: true}, true
	}
	return sortPlan{}, false
}

func (p sortPlan) orderBy(dir string) string {
	d := "ASC"
	if dir == "desc" {
		d = "DESC"
	}
	order := p.baseExpr + p.collate + " " + d
	if p.nullable {
		order += " NULLS LAST"
	}
	return order + ", issues.id ASC"
}

// keyset builds the WHERE clause that advances past the cursor row. id is a
// unique ASC tiebreaker in every case. For nullable keys the `OR baseExpr IS
// NULL` disjunct advances past the non-null block once exhausted; a cursor with
// a nil Value means we're already inside the NULL block and page by id there.
func (p sortPlan) keyset(cursor *IssueCursor, dir string) (string, []any) {
	if cursor == nil {
		return "", nil
	}
	if cursor.Value == nil {
		return "(" + p.baseExpr + " IS NULL AND issues.id > ?)", []any{cursor.ID}
	}

	op := ">"
	if dir == "desc" {
		op = "<"
	}
	key := p.baseExpr + p.collate
	param := "?" + p.cast
	sql := "(" + key + " " + op + " " + param +
		" OR (" + key + " = " + param + " AND issues.id > ?)"
	args := []any{*cursor.Value, *cursor.Value, cursor.ID}
	if p.nullable {
		sql += " OR " + p.baseExpr + " IS NULL"
	}
	sql += ")"
	return sql, args
}

// ListIssues returns one keyset page. It runs a lightweight id+sort_value query
// (which carries the joins/filters/keyset/order and hits the indexes), then
// hydrates the ≤limit rows with Tags preloaded, preserving page order.
func ListIssues(ctx context.Context, params IssueListParams) (IssueListResult, error) {
	plan, ok := buildSortPlan(params.SortField)
	if !ok {
		return IssueListResult{}, fmt.Errorf("invalid sort field: %s", params.SortField)
	}
	dir := "asc"
	if params.SortDir == "desc" {
		dir = "desc"
	}
	limit := params.Limit
	if limit <= 0 {
		limit = 50
	}
	if limit > 100 {
		limit = 100
	}

	q := database.DB.WithContext(ctx).Model(&models.Issue{})
	for _, j := range plan.joins {
		q = q.Joins(j)
	}
	q = applyScope(q, params.Scope)
	q = applyFilters(q, params.Filters)
	q = applySearch(q, params.Search)
	if params.Scheduled {
		q = q.Where("(issues.start_date IS NOT NULL OR issues.due_date IS NOT NULL)")
	}
	if ks, args := plan.keyset(params.Cursor, dir); ks != "" {
		q = q.Where(ks, args...)
	}
	q = q.Select("issues.id AS id, ("+plan.baseExpr+")::text AS sort_value").
		Order(plan.orderBy(dir)).
		Limit(limit + 1)

	type idRow struct {
		ID        uuid.UUID `gorm:"column:id"`
		SortValue *string   `gorm:"column:sort_value"`
	}
	var rows []idRow
	if err := q.Scan(&rows).Error; err != nil {
		return IssueListResult{}, err
	}

	var next *string
	if len(rows) > limit {
		last := rows[limit-1]
		token := EncodeCursor(last.SortValue, last.ID)
		next = &token
		rows = rows[:limit]
	}

	ids := make([]uuid.UUID, len(rows))
	for i, r := range rows {
		ids[i] = r.ID
	}

	issues, err := loadIssuesByIDsPreservingOrder(ctx, ids)
	if err != nil {
		return IssueListResult{}, err
	}

	return IssueListResult{Items: issues, NextCursor: next}, nil
}

func loadIssuesByIDsPreservingOrder(ctx context.Context, ids []uuid.UUID) ([]models.Issue, error) {
	if len(ids) == 0 {
		return []models.Issue{}, nil
	}

	issues, err := gorm.G[models.Issue](database.DB).
		Preload("Tags", nil).
		Where("id IN ?", ids).
		Find(ctx)
	if err != nil {
		return nil, err
	}

	byID := make(map[uuid.UUID]models.Issue, len(issues))
	for i := range issues {
		setIssueTagIDs(&issues[i])
		// The paginated list path deliberately does not preload sub-issue /
		// dependency associations (needed only on the issue detail page), but
		// keep the id slices non-nil so the JSON shape stays stable.
		issues[i].SubIssueIDs = []uuid.UUID{}
		issues[i].BlockedByIssueIDs = []uuid.UUID{}
		issues[i].BlockingIssueIDs = []uuid.UUID{}
		byID[issues[i].ID] = issues[i]
	}

	ordered := make([]models.Issue, 0, len(ids))
	for _, id := range ids {
		if is, ok := byID[id]; ok {
			ordered = append(ordered, is)
		}
	}
	return ordered, nil
}

// SummarizeIssues returns per-group counts plus the total distinct-issue count
// and story-point sum, all under the same filter/visibility predicate as the
// list. Callers use the groups to render group headers / board columns.
func SummarizeIssues(ctx context.Context, params IssueSummaryParams) (IssueSummary, error) {
	base := func() *gorm.DB {
		q := database.DB.WithContext(ctx).Model(&models.Issue{})
		q = applyScope(q, params.Scope)
		q = applyFilters(q, params.Filters)
		q = applySearch(q, params.Search)
		return q
	}

	var totals struct {
		Total          int64
		StoryPointsSum int64
	}
	if err := base().
		Select("COUNT(*) AS total, COALESCE(SUM(issues.story_points), 0) AS story_points_sum").
		Scan(&totals).Error; err != nil {
		return IssueSummary{}, err
	}

	groups, err := summaryGroups(base, params.GroupBy)
	if err != nil {
		return IssueSummary{}, err
	}

	return IssueSummary{
		Groups:         groups,
		Total:          totals.Total,
		StoryPointsSum: totals.StoryPointsSum,
	}, nil
}

func summaryGroups(base func() *gorm.DB, groupBy string) ([]IssueGroupCount, error) {
	if groupBy == "" || groupBy == "none" {
		return []IssueGroupCount{}, nil
	}
	if groupBy == "tag" {
		return tagGroups(base)
	}

	expr, ok := groupExpr(groupBy)
	if !ok {
		return nil, fmt.Errorf("invalid groupBy: %s", groupBy)
	}

	rows := []IssueGroupCount{}
	if err := base().
		Select(expr + " AS group_key, COUNT(*) AS count").
		Group(expr).
		Scan(&rows).Error; err != nil {
		return nil, err
	}
	return rows, nil
}

func tagGroups(base func() *gorm.DB) ([]IssueGroupCount, error) {
	rows := []IssueGroupCount{}
	if err := base().
		Joins("JOIN issue_tag it ON it.issue_id = issues.id").
		Select("it.tag_id::text AS group_key, COUNT(*) AS count").
		Group("it.tag_id").
		Scan(&rows).Error; err != nil {
		return nil, err
	}

	var noneCount int64
	if err := base().
		Where("NOT EXISTS (SELECT 1 FROM issue_tag it WHERE it.issue_id = issues.id)").
		Count(&noneCount).Error; err != nil {
		return nil, err
	}
	if noneCount > 0 {
		// Bare "none", matching the fk groupings' convention (COALESCE(...,
		// 'none')) so the frontend needs no per-field translation between a
		// group key and the equivalent filter value.
		rows = append(rows, IssueGroupCount{GroupKey: "none", Count: noneCount})
	}
	return rows, nil
}

func groupExpr(groupBy string) (string, bool) {
	switch groupBy {
	case "status":
		return "issues.status_id::text", true
	case "priority":
		return "COALESCE(issues.priority_level_id::text, 'none')", true
	case "assignee":
		return "COALESCE(issues.assignee_id::text, 'none')", true
	case "project":
		return "COALESCE(issues.project_id::text, 'none')", true
	case "sprint":
		return "COALESCE(issues.sprint_id::text, 'none')", true
	case "dueDate":
		return dateBucketExpr("issues.due_date"), true
	case "startDate":
		return dateBucketExpr("issues.start_date"), true
	case "quarter":
		return "COALESCE('quarter:' || to_char(issues.due_date, 'YYYY') || '-Q' || extract(quarter from issues.due_date)::text, 'quarter:none')", true
	}
	return "", false
}

func dateBucketExpr(col string) string {
	weekEnd := "(date_trunc('week', CURRENT_DATE) + interval '6 days')::date"
	return "CASE " +
		"WHEN " + col + " IS NULL THEN 'date:none' " +
		"WHEN " + col + "::date < CURRENT_DATE THEN 'date:overdue' " +
		"WHEN " + col + "::date = CURRENT_DATE THEN 'date:today' " +
		"WHEN " + col + "::date <= " + weekEnd + " THEN 'date:week' " +
		"ELSE 'date:later' END"
}
