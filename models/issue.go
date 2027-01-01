package models

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

type Issue struct {
	ID              uuid.UUID  `json:"id"`
	WorkspaceID     uuid.UUID  `json:"workspaceId"`
	TeamID          uuid.UUID  `json:"teamId"`
	StatusID        uuid.UUID  `json:"statusId"`
	PriorityLevelID *uuid.UUID `json:"priorityLevelId"`
	AssigneeID      *uuid.UUID `json:"assigneeId"`
	ParentIssueID   *uuid.UUID `json:"parentIssueId"`
	ProjectID       *uuid.UUID `json:"projectId"`
	MilestoneID     *uuid.UUID `json:"milestoneId"`
	SprintID        *uuid.UUID `json:"sprintId"`
	// DuplicateOfID is the original, for an issue whose status says it is a
	// duplicate.
	DuplicateOfID  *uuid.UUID `json:"duplicateOfId"`
	CreatedByID    *uuid.UUID `json:"createdById"`
	Title          string     `json:"title"`
	Description    string     `json:"description"`
	IssueKey       string     `json:"issueKey"`
	StartDate      *time.Time `json:"startDate"`
	DueDate        *time.Time `json:"dueDate"`
	StoryPoints    *int       `json:"storyPoints"`
	DonePercentage int        `json:"donePercentage"`
	Order          string     `json:"order" db:"sort_order"`
	CreatedAt      time.Time  `json:"createdAt"`
	UpdatedAt      time.Time  `json:"updatedAt"`

	Tags []Tag `json:"-" model:"belongs_to_many,table=issue_tag"`
	// A row (issue_id, blocked_by_issue_id) of issue_blocker means that
	// issue_id is blocked by blocked_by_issue_id.
	BlockedBy []Issue `json:"-" model:"belongs_to_many,table=issue_blocker,parent_column=issue_id,related_column=blocked_by_issue_id"`
	Blocking  []Issue `json:"-" model:"belongs_to_many,table=issue_blocker,parent_column=blocked_by_issue_id,related_column=issue_id"`
}

// IssueReference is enough of an issue to name it and link to it.
type IssueReference struct {
	ID       uuid.UUID `json:"id"`
	IssueKey string    `json:"issueKey"`
	Title    string    `json:"title"`
}

type IssueDetails struct {
	Issue
	Parent            *IssueReference `json:"parent"`
	TagIDs            []uuid.UUID     `json:"tagIds"`
	SubIssueIDs       []uuid.UUID     `json:"subIssueIds"`
	BlockedByIssueIDs []uuid.UUID     `json:"blockedByIssueIds"`
	BlockingIssueIDs  []uuid.UUID     `json:"blockingIssueIds"`
	// CustomFields are the values it has, by field.
	CustomFields map[uuid.UUID]string `json:"customFields"`
}

type issueLink struct {
	IssueID uuid.UUID
	ID      uuid.UUID
}

// DescribeIssues gives each issue its tags and the issues linked to it, leaving
// out the linked issues that the visibility doesn't take in.
func DescribeIssues(ctx context.Context, issues []Issue, visibility Visibility) ([]IssueDetails, error) {
	details := make([]IssueDetails, len(issues))
	ids := make([]uuid.UUID, len(issues))
	for i, issue := range issues {
		ids[i] = issue.ID
	}
	if len(ids) == 0 {
		return details, nil
	}

	links := func(query *db.Query, issueColumn, idColumn string) (map[uuid.UUID][]uuid.UUID, error) {
		rows, err := query.
			Select(issueColumn+" as issue_id", idColumn+" as id").
			WhereIn(issueColumn, ids).
			OrderBy(idColumn).
			Get[issueLink](ctx)
		if err != nil {
			return nil, err
		}

		byIssue := map[uuid.UUID][]uuid.UUID{}
		for _, row := range rows {
			byIssue[row.IssueID] = append(byIssue[row.IssueID], row.ID)
		}

		return byIssue, nil
	}
	linked := func(column string) *db.Query {
		return visibility.Scope(db.Table("issue_blocker").Join("issues", "issues.id", "=", column))
	}

	tags, err := links(db.Table("issue_tag"), "issue_tag.issue_id", "issue_tag.tag_id")
	if err != nil {
		return nil, err
	}
	// IDs are time-ordered, so sub-issues come out oldest first.
	subIssues, err := links(visibility.Scope(db.Table("issues")), "issues.parent_issue_id", "issues.id")
	if err != nil {
		return nil, err
	}
	blockedBy, err := links(linked("issue_blocker.blocked_by_issue_id"), "issue_blocker.issue_id", "issue_blocker.blocked_by_issue_id")
	if err != nil {
		return nil, err
	}
	blocking, err := links(linked("issue_blocker.issue_id"), "issue_blocker.blocked_by_issue_id", "issue_blocker.issue_id")
	if err != nil {
		return nil, err
	}

	parents, err := parentsOf(ctx, issues, visibility)
	if err != nil {
		return nil, err
	}
	customFields, err := customFieldValues(ctx, ids)
	if err != nil {
		return nil, err
	}

	for i, issue := range issues {
		var parent *IssueReference
		if issue.ParentIssueID != nil {
			parent = parents[*issue.ParentIssueID]
		}
		details[i] = IssueDetails{
			Issue:             issue,
			Parent:            parent,
			TagIDs:            append([]uuid.UUID{}, tags[issue.ID]...),
			SubIssueIDs:       append([]uuid.UUID{}, subIssues[issue.ID]...),
			BlockedByIssueIDs: append([]uuid.UUID{}, blockedBy[issue.ID]...),
			BlockingIssueIDs:  append([]uuid.UUID{}, blocking[issue.ID]...),
			CustomFields:      customFields[issue.ID],
		}
		if details[i].CustomFields == nil {
			details[i].CustomFields = map[uuid.UUID]string{}
		}
	}

	return details, nil
}

func parentsOf(ctx context.Context, issues []Issue, visibility Visibility) (map[uuid.UUID]*IssueReference, error) {
	parents := map[uuid.UUID]*IssueReference{}
	var ids []uuid.UUID
	for _, issue := range issues {
		if issue.ParentIssueID != nil {
			ids = append(ids, *issue.ParentIssueID)
		}
	}
	if len(ids) == 0 {
		return parents, nil
	}

	found, err := visibility.Scope(db.Table("issues").WhereIn("issues.id", ids)).
		Select("issues.id", "issues.issue_key", "issues.title").
		Get[IssueReference](ctx)
	if err != nil {
		return nil, err
	}
	for _, parent := range found {
		parents[parent.ID] = &parent
	}

	return parents, nil
}

func (i Issue) Describe(ctx context.Context, visibility Visibility) (IssueDetails, error) {
	details, err := DescribeIssues(ctx, []Issue{i}, visibility)
	if err != nil {
		return IssueDetails{}, err
	}

	return details[0], nil
}

// Linked is every issue linked to this one: its parent and sub-issues, and the
// issues that block it or that it blocks.
func (d IssueDetails) Linked() []uuid.UUID {
	linked := slices.Concat(d.SubIssueIDs, d.BlockedByIssueIDs, d.BlockingIssueIDs)
	if d.Parent != nil {
		linked = append(linked, d.Parent.ID)
	}

	return linked
}

// Only leaves out the linked issues that aren't seen.
func (d IssueDetails) Only(seen func(uuid.UUID) bool) IssueDetails {
	keep := func(ids []uuid.UUID) []uuid.UUID {
		return slices.DeleteFunc(slices.Clone(ids), func(id uuid.UUID) bool { return !seen(id) })
	}
	d.SubIssueIDs = keep(d.SubIssueIDs)
	d.BlockedByIssueIDs = keep(d.BlockedByIssueIDs)
	d.BlockingIssueIDs = keep(d.BlockingIssueIDs)
	if d.Parent != nil && !seen(d.Parent.ID) {
		d.Parent = nil
	}

	return d
}

// leadsToIssue is true of an issue when following the originals from the one
// given reaches it, or when it is that one. It takes the ID to start from.
const leadsToIssue = `exists (
	with recursive originals as (
		select start.id, start.duplicate_of_id from issues start where start.id = ?
		union
		select next.id, next.duplicate_of_id from issues next
		join originals on originals.duplicate_of_id = next.id
	)
	select 1 from originals where originals.id = issues.id
)`

// IsOriginalOf says whether the other issue is a duplicate of this one, also by
// way of others, or is this one.
func (i *Issue) IsOriginalOf(ctx context.Context, otherID uuid.UUID) (bool, error) {
	return db.Table("issues").WhereEq("issues.id", i.ID).WhereRaw(leadsToIssue, otherID).Exists(ctx)
}

// NextIssueKey claims the workspace's next key for a team code, like "ENG-3".
// Call it with the workspace locked. A deleted issue's key isn't used again.
func (w *Workspace) NextIssueKey(ctx context.Context, teamCode string) (string, error) {
	counter := db.Table("issue_key_counters").
		WhereEq("workspace_id", w.ID).
		WhereEq("team_code", teamCode)

	last, err := counter.Value[int64](ctx, "last_value")
	switch {
	case db.IsNotFound(err):
		err = db.Table("issue_key_counters").Insert(ctx, db.Values{
			"workspace_id": w.ID,
			"team_code":    teamCode,
			"last_value":   1,
		})
	case err == nil:
		_, err = counter.Update(ctx, db.Values{"last_value": last + 1})
	}
	if err != nil {
		return "", err
	}

	return fmt.Sprintf("%s-%d", teamCode, last+1), nil
}

// The characters order keys are made of, as the client makes them. A key never
// ends in the lowest: nothing would sort between it and the key without it.
const (
	orderLow  = '0'
	orderHigh = 'z'
)

// OrderAfter is an order key that sorts after the given one. It counts up, so
// keys stay short however many issues are put at the end one after another.
func OrderAfter(key string) string {
	if key == "" {
		return "m"
	}

	next := []byte(key)
	for i := len(next) - 1; i >= 0; i-- {
		if next[i] < orderHigh {
			next[i]++
			return string(next)
		}
		next[i] = orderLow + 1
	}

	// Every place is at its highest. Twice the places leave room for many more.
	return key + strings.Repeat(string(rune(orderLow+1)), len(key))
}

// NextIssueOrder is the order key that puts a new issue after all the
// workspace's others. Call it with the workspace locked.
func (w *Workspace) NextIssueOrder(ctx context.Context) (string, error) {
	last, err := db.Table("issues").
		WhereEq("workspace_id", w.ID).
		OrderByRaw(`sort_order collate "C" desc`).
		Value[string](ctx, "sort_order")
	if err != nil && !db.IsNotFound(err) {
		return "", err
	}

	return OrderAfter(last), nil
}

// RecalculateProgress sets an issue's done percentage to the mean of its
// sub-issues', and carries the change up to the issues above it. An issue that
// has no sub-issues keeps the value it has. Call it with the workspace locked.
func RecalculateProgress(ctx context.Context, issueID *uuid.UUID) error {
	for issueID != nil {
		values, err := db.Table("issues").
			WhereEq("parent_issue_id", *issueID).
			Pluck[int](ctx, "done_percentage")
		if err != nil || len(values) == 0 {
			return err
		}

		sum := 0
		for _, value := range values {
			sum += value
		}
		mean := (sum + len(values)/2) / len(values)

		issue, err := model.Query[Issue]().WhereEq("id", *issueID).First(ctx)
		if err != nil {
			return err
		}
		if issue.DonePercentage == mean {
			return nil
		}
		if err := model.Update(ctx, &issue, db.Values{"done_percentage": mean}); err != nil {
			return err
		}

		issueID = issue.ParentIssueID
	}

	return nil
}
