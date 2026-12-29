package teamissues

import (
	"context"
	"net/http"
	"slices"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/handlers/issues"
	"app/models"
	"app/policies"
)

// UpdateIssues makes the same changes to each of the issues. Orders, when sent,
// ranks them: one order key for each issue, in the order of the IDs.
type UpdateIssues struct {
	IssueIDs        []uuid.UUID                      `json:"issueIds"`
	Orders          []string                         `json:"orders"`
	SprintID        validation.Sometimes[*uuid.UUID] `json:"sprintId"`
	StatusID        validation.Sometimes[uuid.UUID]  `json:"statusId"`
	PriorityLevelID validation.Sometimes[*uuid.UUID] `json:"priorityLevelId"`
	AssigneeID      validation.Sometimes[*uuid.UUID] `json:"assigneeId"`
	ProjectID       validation.Sometimes[*uuid.UUID] `json:"projectId"`
}

func (f *UpdateIssues) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.IssueIDs, rule.Required, rule.Max(500)),
		rule.Field(&f.Orders,
			rule.When(len(f.Orders) > 0, rule.Size(len(f.IssueIDs))),
			rule.Each(rule.Required, rule.Max(255)),
		),
	)
}

func (f *UpdateIssues) changes(id uuid.UUID) issues.UpdateIssue {
	changes := issues.UpdateIssue{
		SprintID:        f.SprintID,
		StatusID:        f.StatusID,
		PriorityLevelID: f.PriorityLevelID,
		AssigneeID:      f.AssigneeID,
		ProjectID:       f.ProjectID,
	}
	if len(f.Orders) > 0 {
		changes.Order = validation.Sometimes[string]{Value: f.Orders[slices.Index(f.IssueIDs, id)], Present: true}
	}

	return changes
}

// Update changes several of the team's issues at once, all of them or none.
func Update(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateIssues]()
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		chosen, err := model.Related[models.Issue](&workspace, "issues").
			WhereEq("team_id", team.ID).
			WhereIn("id", form.IssueIDs).
			OrderBy("created_at").
			OrderBy("id").
			Get(ctx)
		if err != nil {
			return err
		}
		if len(chosen) != len(form.IssueIDs) {
			return web.Errorf(http.StatusNotFound, "Some of the issues are no longer in this team")
		}

		return issues.EditAll(ctx, &workspace, r.User[models.User](), chosen, form.changes)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
