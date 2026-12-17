package listeners

import (
	"context"
	"slices"
	"uuid"

	laravel "go.laravel.com"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/events"
	"app/models"
	"app/realtime"
	"app/services"
)

// These tell the browsers with a workspace open what changed in it, each only
// what its user may see. They run once the transaction that made the change has
// committed, so what they read is what was saved, and a change that was rolled
// back is never told. Telling is best effort: the change is saved by then, so a
// failure is reported rather than failing the request that made it, and a
// browser that missed an event catches up when it comes back or reconnects.

// maxDepth is how many issues up a chain of parents to follow.
const maxDepth = 50

// room is the browsers with a workspace open.
type room struct {
	hub         *realtime.Hub
	workspaceID uuid.UUID
	users       []uuid.UUID
}

// enter finds who has the workspace open, and says whether anyone does. When no
// one does, there is nothing to tell and no need to read anything.
func enter(ctx context.Context, workspaceID uuid.UUID) (room, bool) {
	hub := services.From(ctx).Hub
	users := hub.Connected(workspaceID)

	return room{hub: hub, workspaceID: workspaceID, users: users}, len(users) > 0
}

// told runs what tells the room, and reports its failure.
func told(ctx context.Context, tell func() error) error {
	if err := tell(); err != nil {
		laravel.Report(ctx, err)
	}

	return nil
}

// removed is an issue as a browser is told it has gone: its contents aren't
// sent, as someone who has lost sight of an issue may not read it.
type removed struct {
	ID          uuid.UUID `json:"id"`
	TeamID      uuid.UUID `json:"teamId"`
	WorkspaceID uuid.UUID `json:"workspaceId"`
}

type feedChanged struct {
	IssueID uuid.UUID `json:"issueId"`
}

type sprintRemoved struct {
	ID     uuid.UUID `json:"id"`
	TeamID uuid.UUID `json:"teamId"`
}

// issues tells everyone who may see each issue how it is now.
func (rm room) issues(ctx context.Context, eventType string, issues []models.Issue) error {
	if len(issues) == 0 {
		return nil
	}

	details, err := models.DescribeIssues(ctx, issues)
	if err != nil {
		return err
	}
	for _, issue := range details {
		users, err := models.IssueViewers(ctx, issue.WorkspaceID, issue.TeamID, issue.CreatedByID, rm.users)
		if err != nil {
			return err
		}
		rm.hub.Publish(rm.workspaceID, users, eventType, issue)
	}

	return nil
}

// feed tells everyone who may see the issue that what is under it has changed.
func (rm room) feed(ctx context.Context, issue models.Issue) error {
	users, err := models.IssueViewers(ctx, issue.WorkspaceID, issue.TeamID, issue.CreatedByID, rm.users)
	if err != nil {
		return err
	}
	rm.hub.Publish(rm.workspaceID, users, "issue:feed-updated", feedChanged{IssueID: issue.ID})

	return nil
}

// issue reads an issue, and says whether it is still there.
func issue(ctx context.Context, id uuid.UUID) (models.Issue, bool, error) {
	found, err := model.Query[models.Issue]().WhereEq("id", id).First(ctx)
	if db.IsNotFound(err) {
		return found, false, nil
	}

	return found, err == nil, err
}

// above reads the issues above the one with this parent, nearest first.
func above(ctx context.Context, parentID *uuid.UUID) ([]models.Issue, error) {
	var chain []models.Issue
	for id := parentID; id != nil && len(chain) < maxDepth; {
		parent, found, err := issue(ctx, *id)
		if err != nil || !found {
			return chain, err
		}
		chain = append(chain, parent)
		id = parent.ParentIssueID
	}

	return chain, nil
}

// PublishIssueCreated tells of a new issue, and of the issues above it, which
// have a sub-issue more.
func PublishIssueCreated(ctx context.Context, e events.IssueCreated) error {
	room, ok := enter(ctx, e.WorkspaceID)
	if !ok {
		return nil
	}

	return told(ctx, func() error {
		created, found, err := issue(ctx, e.IssueID)
		if err != nil || !found {
			return err
		}
		if err := room.issues(ctx, "issue:created", []models.Issue{created}); err != nil {
			return err
		}
		parents, err := above(ctx, created.ParentIssueID)
		if err != nil {
			return err
		}

		return room.issues(ctx, "issue:updated", parents)
	})
}

// PublishIssueChanged tells of a change to an issue. When it moved to another
// team, the people of the first team are told it has gone from there: some of
// them can't see it any more, and for the rest it is in a new place.
func PublishIssueChanged(ctx context.Context, e events.IssueChanged) error {
	room, ok := enter(ctx, e.WorkspaceID)
	if !ok {
		return nil
	}

	return told(ctx, func() error {
		changed, found, err := issue(ctx, e.IssueID)
		if err != nil || !found {
			return err
		}

		if e.FromTeamID != nil {
			users, err := models.IssueViewers(ctx, changed.WorkspaceID, *e.FromTeamID, changed.CreatedByID, room.users)
			if err != nil {
				return err
			}
			room.hub.Publish(room.workspaceID, users, "issue:deleted",
				removed{ID: changed.ID, TeamID: *e.FromTeamID, WorkspaceID: changed.WorkspaceID})
		}
		if err := room.issues(ctx, "issue:updated", []models.Issue{changed}); err != nil {
			return err
		}
		var related []models.Issue
		if len(e.RelatedIssueIDs) > 0 {
			related, err = model.Query[models.Issue]().WhereIn("id", e.RelatedIssueIDs).Get(ctx)
			if err != nil {
				return err
			}
		}
		if e.Progress {
			parents, err := above(ctx, changed.ParentIssueID)
			if err != nil {
				return err
			}
			related = append(related, parents...)
		}
		if err := room.issues(ctx, "issue:updated", related); err != nil {
			return err
		}

		return room.feed(ctx, changed)
	})
}

// PublishIssueDeleted tells of an issue that is gone, of the issues that had it
// as their parent and are top-level now, and of the issues above it.
func PublishIssueDeleted(ctx context.Context, e events.IssueDeleted) error {
	room, ok := enter(ctx, e.WorkspaceID)
	if !ok {
		return nil
	}

	return told(ctx, func() error {
		users, err := models.IssueViewers(ctx, e.WorkspaceID, e.TeamID, e.CreatedByID, room.users)
		if err != nil {
			return err
		}
		room.hub.Publish(room.workspaceID, users, "issue:deleted",
			removed{ID: e.IssueID, TeamID: e.TeamID, WorkspaceID: e.WorkspaceID})

		var left []models.Issue
		if len(e.SubIssueIDs) > 0 {
			left, err = model.Query[models.Issue]().WhereIn("id", e.SubIssueIDs).Get(ctx)
			if err != nil {
				return err
			}
		}
		parents, err := above(ctx, e.ParentIssueID)
		if err != nil {
			return err
		}

		return room.issues(ctx, "issue:updated", slices.Concat(left, parents))
	})
}

// PublishIssueFeedChanged tells of a change to what is under an issue.
func PublishIssueFeedChanged(ctx context.Context, e events.IssueFeedChanged) error {
	room, ok := enter(ctx, e.WorkspaceID)
	if !ok {
		return nil
	}

	return told(ctx, func() error {
		changed, found, err := issue(ctx, e.IssueID)
		if err != nil || !found {
			return err
		}

		return room.feed(ctx, changed)
	})
}

// PublishNotifications tells each person of the notifications that are theirs,
// as long as they may still see the issue they are about.
func PublishNotifications(ctx context.Context, e events.NotificationsCreated) error {
	room, ok := enter(ctx, e.WorkspaceID)
	if !ok {
		return nil
	}

	return told(ctx, func() error {
		records, err := model.Query[models.Notification]().
			WhereIn("id", e.IDs).
			WhereIn("recipient_id", room.users).
			OrderBy("created_at").
			OrderBy("id").
			Get(ctx)
		if err != nil || len(records) == 0 {
			return err
		}

		details, err := models.DescribeNotifications(ctx, records)
		if err != nil {
			return err
		}

		recipients := map[uuid.UUID][]uuid.UUID{}
		for _, record := range records {
			if !slices.Contains(recipients[record.IssueID], record.RecipientID) {
				recipients[record.IssueID] = append(recipients[record.IssueID], record.RecipientID)
			}
		}
		mayRead := map[uuid.UUID][]uuid.UUID{}
		for issueID, among := range recipients {
			about, found, err := issue(ctx, issueID)
			if err != nil {
				return err
			}
			if !found {
				continue
			}
			mayRead[issueID], err = models.IssueViewers(ctx, about.WorkspaceID, about.TeamID, about.CreatedByID, among)
			if err != nil {
				return err
			}
		}

		for _, notification := range details {
			if slices.Contains(mayRead[notification.IssueID], notification.RecipientID) {
				room.hub.Publish(room.workspaceID, []uuid.UUID{notification.RecipientID}, "notification", notification)
			}
		}

		return nil
	})
}

// PublishSprintChanged tells of a sprint that was made or changed. A draft is
// its creator's alone, so when a sprint becomes one, everyone else is told it
// has gone.
func PublishSprintChanged(ctx context.Context, e events.SprintChanged) error {
	room, ok := enter(ctx, e.WorkspaceID)
	if !ok {
		return nil
	}

	return told(ctx, func() error {
		sprint, err := model.Query[models.Sprint]().WhereEq("id", e.SprintID).First(ctx)
		if db.IsNotFound(err) {
			return nil
		}
		if err != nil {
			return err
		}

		draft, err := sprint.IsDraft(ctx)
		if err != nil {
			return err
		}
		users, err := models.TeamViewers(ctx, sprint.WorkspaceID, sprint.TeamID, room.users)
		if err != nil {
			return err
		}

		if !draft {
			room.hub.Publish(room.workspaceID, users, "sprint:upserted", sprint)

			return nil
		}

		if !e.WasPrivate {
			room.hub.Publish(room.workspaceID, others(users, sprint.CreatedByID), "sprint:removed",
				sprintRemoved{ID: sprint.ID, TeamID: sprint.TeamID})
		}
		room.hub.Publish(room.workspaceID, creator(users, sprint.CreatedByID), "sprint:upserted", sprint)

		return nil
	})
}

// PublishSprintDeleted tells of a sprint that is gone, to those who could see it.
func PublishSprintDeleted(ctx context.Context, e events.SprintDeleted) error {
	room, ok := enter(ctx, e.WorkspaceID)
	if !ok {
		return nil
	}

	return told(ctx, func() error {
		users, err := models.TeamViewers(ctx, e.WorkspaceID, e.TeamID, room.users)
		if err != nil {
			return err
		}
		if e.WasPrivate {
			users = creator(users, e.CreatedByID)
		}
		room.hub.Publish(room.workspaceID, users, "sprint:removed", sprintRemoved{ID: e.SprintID, TeamID: e.TeamID})

		return nil
	})
}

// creator is the users who made the sprint.
func creator(users []uuid.UUID, createdByID *uuid.UUID) []uuid.UUID {
	return slices.DeleteFunc(slices.Clone(users), func(id uuid.UUID) bool {
		return createdByID == nil || id != *createdByID
	})
}

// others is the users who didn't make the sprint.
func others(users []uuid.UUID, createdByID *uuid.UUID) []uuid.UUID {
	return slices.DeleteFunc(slices.Clone(users), func(id uuid.UUID) bool {
		return createdByID != nil && id == *createdByID
	})
}
