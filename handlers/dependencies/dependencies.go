package dependencies

import (
	"context"
	"net/http"
	"slices"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/broadcast"
	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/events"
	"app/handlers/access"
	"app/handlers/issues"
	"app/models"
	"app/policies"
)

type UpdateDependencies struct {
	BlockedByIssueIDs validation.Sometimes[[]uuid.UUID] `json:"blockedByIssueIds"`
	BlockingIssueIDs  validation.Sometimes[[]uuid.UUID] `json:"blockingIssueIds"`
	// DuplicateOfID also gives the issue a Duplicate status if it has another.
	DuplicateOfID validation.Sometimes[*uuid.UUID] `json:"duplicateOfId"`
}

func (f *UpdateDependencies) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.BlockedByIssueIDs, rule.Max(100)),
		rule.Field(&f.BlockingIssueIDs, rule.Max(100)),
	)
}

func Update(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.LinkIssue)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateDependencies]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		issue, err = model.Related[models.Issue](&workspace, "issues").Find(ctx, issue.ID)
		if err != nil {
			return err
		}
		if err := auth.Authorize(ctx, policies.LinkIssue(&workspace, &issue)); err != nil {
			return err
		}

		if original, sent := form.DuplicateOfID.Get(); sent {
			if err := duplicate(ctx, &workspace, &issue, user, original); err != nil {
				return err
			}
		}

		return apply(ctx, &workspace, &issue, user, form)
	})
	if db.IsNotFound(err) {
		return web.Abort(http.StatusNotFound)
	}
	if err != nil {
		return web.Fail(err)
	}

	visibility, err := workspace.VisibilityOf(r, user)
	if err != nil {
		return web.Fail(err)
	}
	described, err := issue.Describe(r, visibility)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described)
}

// duplicate links the issue to its original, or takes the link away. Its status
// then stays what it is.
func duplicate(ctx context.Context, workspace *models.Workspace, issue *models.Issue, user *models.User, originalID *uuid.UUID) error {
	if originalID == nil && issue.DuplicateOfID == nil ||
		originalID != nil && issue.DuplicateOfID != nil && *originalID == *issue.DuplicateOfID {
		return nil
	}

	var related []uuid.UUID
	if issue.DuplicateOfID != nil {
		related = append(related, *issue.DuplicateOfID)
	}
	change := models.Change{Field: models.ActivityDependency, Message: "removed the link to the original"}

	if originalID != nil {
		original, err := model.Related[models.Issue](workspace, "issues").Find(ctx, *originalID)
		if db.IsNotFound(err) {
			return web.Errorf(http.StatusBadRequest, "Invalid issue link")
		}
		if err != nil {
			return err
		}
		if err := auth.Authorize(ctx, policies.ViewIssue(workspace, &original)); err != nil {
			return web.Errorf(http.StatusBadRequest, "Invalid issue link")
		}
		circular, err := issue.IsOriginalOf(ctx, original.ID)
		if err != nil {
			return err
		}
		if circular {
			return web.Errorf(http.StatusBadRequest, "%s is itself a duplicate of this issue", original.IssueKey)
		}
		if err := markDuplicate(ctx, workspace, issue, user); err != nil {
			return err
		}
		related = append(related, original.ID)
		change.Message = "marked as a duplicate of " + original.IssueKey
	}

	if err := model.Update(ctx, issue, db.Values{"duplicate_of_id": originalID}); err != nil {
		return err
	}
	if err := issue.Record(ctx, user.ID, change); err != nil {
		return err
	}
	if err := issue.NotifyFollowers(ctx, user, models.NotificationActivity, change); err != nil {
		return err
	}

	return event.Dispatch(broadcast.ToOthers(ctx), events.IssueChanged{WorkspaceID: workspace.ID, IssueID: issue.ID, RelatedIssueIDs: related})
}

func markDuplicate(ctx context.Context, workspace *models.Workspace, issue *models.Issue, user *models.User) error {
	statuses, err := model.Related[models.Status](workspace, "statuses").
		WhereEq("status_type", models.StatusDuplicate).
		OrderBy("sort_order").
		Get(ctx)
	if err != nil {
		return err
	}
	if len(statuses) == 0 {
		return web.Errorf(http.StatusBadRequest, "The workspace has no status of the Duplicate kind")
	}
	if slices.ContainsFunc(statuses, func(status models.Status) bool { return status.ID == issue.StatusID }) {
		return nil
	}

	return issues.Apply(ctx, workspace, issue, user, issues.UpdateIssue{
		StatusID: validation.Sometimes[uuid.UUID]{Value: statuses[0].ID, Present: true},
	})
}

type direction struct {
	relation string
	noun     string
	sent     validation.Sometimes[[]uuid.UUID]

	before []models.Issue
	after  []uuid.UUID
}

func apply(ctx context.Context, workspace *models.Workspace, issue *models.Issue, user *models.User, form UpdateDependencies) error {
	sides := []*direction{
		{relation: "blocked_by", noun: "blocker", sent: form.BlockedByIssueIDs},
		{relation: "blocking", noun: "blocking", sent: form.BlockingIssueIDs},
	}
	invalid := web.Errorf(http.StatusBadRequest, "Invalid issue link")

	role, err := workspace.RoleOf(ctx, user.ID)
	if err != nil {
		return err
	}
	visibility, err := workspace.VisibilityFor(ctx, user, role)
	if err != nil {
		return err
	}

	for _, side := range sides {
		side.before, err = model.Related[models.Issue](issue, side.relation).Get(ctx)
		if err != nil {
			return err
		}

		ids, ok := side.sent.Get()
		if !ok {
			ids = idsOf(side.before)
		}
		for _, id := range ids {
			if !slices.Contains(side.after, id) {
				side.after = append(side.after, id)
			}
		}
	}

	blockedBy, blocking := sides[0], sides[1]
	for _, id := range blockedBy.after {
		if slices.Contains(blocking.after, id) {
			return invalid
		}
	}

	var changes []models.Change
	// The issues on the other end of a link see it change too.
	var related []uuid.UUID
	for _, side := range sides {
		if _, ok := side.sent.Get(); !ok {
			continue
		}
		for _, id := range append(idsOf(side.before), side.after...) {
			if !slices.Contains(related, id) {
				related = append(related, id)
			}
		}
		if slices.Contains(side.after, issue.ID) {
			return invalid
		}

		linked := []models.Issue{}
		if len(side.after) > 0 {
			var err error
			linked, err = model.Related[models.Issue](workspace, "issues").WhereIn("id", side.after).Get(ctx)
			if err != nil {
				return err
			}
		}
		if len(linked) != len(side.after) {
			return invalid
		}

		// A link already there stays, even to an issue the user can't see.
		added := slices.DeleteFunc(slices.Clone(side.after), func(id uuid.UUID) bool {
			return slices.Contains(idsOf(side.before), id)
		})
		if len(added) > 0 {
			visible, err := visibility.Scope(db.Table("issues").WhereIn("issues.id", added)).Count(ctx)
			if err != nil {
				return err
			}
			if visible != len(added) {
				return invalid
			}
		}

		if _, err := model.Sync(ctx, issue, side.relation, side.after); err != nil {
			return err
		}

		changes = append(changes, side.changes("added", linked, side.before)...)
		changes = append(changes, side.changes("removed", side.before, linked)...)
	}

	if err := issue.Record(ctx, user.ID, changes...); err != nil {
		return err
	}

	if err := issue.NotifyFollowers(ctx, user, models.NotificationActivity, changes...); err != nil {
		return err
	}
	if len(changes) == 0 {
		return nil
	}

	return event.Dispatch(broadcast.ToOthers(ctx), events.IssueChanged{WorkspaceID: workspace.ID, IssueID: issue.ID, RelatedIssueIDs: related})
}

func (d *direction) changes(verb string, issues, others []models.Issue) []models.Change {
	var changes []models.Change
	for _, issue := range issues {
		if !slices.Contains(idsOf(others), issue.ID) {
			changes = append(changes, models.Change{
				Field:   models.ActivityDependency,
				Message: verb + " " + d.noun + " " + issue.IssueKey,
			})
		}
	}

	return changes
}

func idsOf(issues []models.Issue) []uuid.UUID {
	ids := make([]uuid.UUID, len(issues))
	for i, issue := range issues {
		ids[i] = issue.ID
	}

	return ids
}
