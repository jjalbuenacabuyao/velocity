package models

import (
	"context"
	"fmt"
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
	SprintID        *uuid.UUID `json:"sprintId"`
	CreatedByID     *uuid.UUID `json:"createdById"`
	Title           string     `json:"title"`
	Description     string     `json:"description"`
	IssueKey        string     `json:"issueKey"`
	StartDate       *time.Time `json:"startDate"`
	DueDate         *time.Time `json:"dueDate"`
	StoryPoints     *int       `json:"storyPoints"`
	DonePercentage  int        `json:"donePercentage"`
	Order           string     `json:"order" db:"sort_order"`
	CreatedAt       time.Time  `json:"createdAt"`
	UpdatedAt       time.Time  `json:"updatedAt"`

	Tags []Tag `json:"-" model:"belongs_to_many,table=issue_tag"`
	// A row (issue_id, blocked_by_issue_id) of issue_blocker means that
	// issue_id is blocked by blocked_by_issue_id.
	BlockedBy []Issue `json:"-" model:"belongs_to_many,table=issue_blocker,parent_column=issue_id,related_column=blocked_by_issue_id"`
	Blocking  []Issue `json:"-" model:"belongs_to_many,table=issue_blocker,parent_column=blocked_by_issue_id,related_column=issue_id"`
}

// IssueDetails is how the API describes an issue: with the IDs of what's
// linked to it.
type IssueDetails struct {
	Issue
	TagIDs            []uuid.UUID `json:"tagIds"`
	SubIssueIDs       []uuid.UUID `json:"subIssueIds"`
	BlockedByIssueIDs []uuid.UUID `json:"blockedByIssueIds"`
	BlockingIssueIDs  []uuid.UUID `json:"blockingIssueIds"`
}

// issueLink is one ID linked to an issue.
type issueLink struct {
	IssueID uuid.UUID
	ID      uuid.UUID
}

// DescribeIssues adds to the issues the IDs of their tags, sub-issues and
// dependencies.
func DescribeIssues(ctx context.Context, issues []Issue) ([]IssueDetails, error) {
	details := make([]IssueDetails, len(issues))
	ids := make([]uuid.UUID, len(issues))
	for i, issue := range issues {
		ids[i] = issue.ID
	}
	if len(ids) == 0 {
		return details, nil
	}

	links := func(table, issueColumn, idColumn string) (map[uuid.UUID][]uuid.UUID, error) {
		rows, err := db.Table(table).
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

	tags, err := links("issue_tag", "issue_id", "tag_id")
	if err != nil {
		return nil, err
	}
	// IDs are time-ordered, so sub-issues come out oldest first.
	subIssues, err := links("issues", "parent_issue_id", "id")
	if err != nil {
		return nil, err
	}
	blockedBy, err := links("issue_blocker", "issue_id", "blocked_by_issue_id")
	if err != nil {
		return nil, err
	}
	blocking, err := links("issue_blocker", "blocked_by_issue_id", "issue_id")
	if err != nil {
		return nil, err
	}

	for i, issue := range issues {
		details[i] = IssueDetails{
			Issue:             issue,
			TagIDs:            append([]uuid.UUID{}, tags[issue.ID]...),
			SubIssueIDs:       append([]uuid.UUID{}, subIssues[issue.ID]...),
			BlockedByIssueIDs: append([]uuid.UUID{}, blockedBy[issue.ID]...),
			BlockingIssueIDs:  append([]uuid.UUID{}, blocking[issue.ID]...),
		}
	}

	return details, nil
}

// Describe adds to the issue the IDs of what's linked to it.
func (i Issue) Describe(ctx context.Context) (IssueDetails, error) {
	details, err := DescribeIssues(ctx, []Issue{i})
	if err != nil {
		return IssueDetails{}, err
	}

	return details[0], nil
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
