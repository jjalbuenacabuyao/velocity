package issues

import (
	"context"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"

	"app/models"
	"app/policies"
)

// EditAll makes the changes that form gives for each issue. Call it inside a
// transaction, with the workspace locked.
func EditAll(ctx context.Context, workspace *models.Workspace, user *models.User, issues []models.Issue, form func(uuid.UUID) UpdateIssue) error {
	for i := range issues {
		if err := auth.Authorize(ctx, policies.EditIssue(workspace, &issues[i])); err != nil {
			return err
		}
		if err := Apply(ctx, workspace, &issues[i], user, form(issues[i].ID)); err != nil {
			return err
		}
	}

	return nil
}

// MoveToSprint puts the issues in a sprint of their team, or with a nil in the
// backlog. Call it as EditAll.
func MoveToSprint(ctx context.Context, workspace *models.Workspace, user *models.User, issues []models.Issue, to *uuid.UUID) error {
	return EditAll(ctx, workspace, user, issues, func(uuid.UUID) UpdateIssue {
		return UpdateIssue{SprintID: validation.Sometimes[*uuid.UUID]{Value: to, Present: true}}
	})
}

// MoveUnfinished moves the sprint's issues that aren't done, cancelled or
// duplicates, and returns how many there were. Call it as EditAll.
func MoveUnfinished(ctx context.Context, workspace *models.Workspace, user *models.User, from uuid.UUID, to *uuid.UUID) (int, error) {
	unfinished, err := model.Related[models.Issue](workspace, "issues").
		WhereEq("sprint_id", from).
		WhereIn("status_id", db.Table("statuses").
			WhereIn("status_type", []int{int(models.StatusBacklog), int(models.StatusInProgress)}).
			Select("id")).
		OrderBy("created_at").
		OrderBy("id").
		Get(ctx)
	if err != nil {
		return 0, err
	}

	return len(unfinished), MoveToSprint(ctx, workspace, user, unfinished, to)
}
