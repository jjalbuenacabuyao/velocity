package listeners

import (
	"context"
	"slices"
	"uuid"

	laravel "go.laravel.com"
	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"

	"app/events"
	"app/models"
)

// These run once the transaction that made the change has committed, so what
// they read is what was saved. The change is saved by then, so a failure is
// reported rather than failing the request that made it.

const maxDepth = 50

type room struct {
	workspaceID uuid.UUID
	users       []uuid.UUID
}

func (rm room) tell(ctx context.Context, users []uuid.UUID, eventType string, data any) error {
	return event.Dispatch(ctx, events.Broadcast{
		WorkspaceID: rm.workspaceID,
		Users:       users,
		Type:        eventType,
		Data:        data,
	})
}

func told(ctx context.Context, workspaceID uuid.UUID, tell func(room) error) error {
	err := func() error {
		users, err := db.Table("workspace_user").
			WhereEq("workspace_id", workspaceID).
			Pluck[uuid.UUID](ctx, "user_id")
		if err != nil || len(users) == 0 {
			return err
		}

		return tell(room{workspaceID: workspaceID, users: users})
	}()
	if err != nil {
		laravel.Report(ctx, err)
	}

	return nil
}

// removed is all a browser is told of an issue that has gone: someone who has
// lost sight of an issue may not read it.
type removed struct {
	ID          uuid.UUID `json:"id"`
	TeamID      uuid.UUID `json:"teamId"`
	WorkspaceID uuid.UUID `json:"workspaceId"`
}

type feedChanged struct {
	IssueID uuid.UUID `json:"issueId"`
}

type sprintFeedChanged struct {
	SprintID uuid.UUID `json:"sprintId"`
}

type sprintRemoved struct {
	ID     uuid.UUID `json:"id"`
	TeamID uuid.UUID `json:"teamId"`
}

// sentIssue is an issue as browsers are told of it. Its description is left
// out, as it has no length limit and Reverb refuses large requests: a page that
// shows it fetches it.
type sentIssue struct {
	models.IssueDetails
	// Hides the issue's own.
	Description *string `json:"description,omitempty"`
}

func (rm room) issues(ctx context.Context, eventType string, issues []models.Issue) error {
	if len(issues) == 0 {
		return nil
	}

	details, err := models.DescribeIssues(ctx, issues, models.Visibility{All: true})
	if err != nil {
		return err
	}
	for _, issue := range details {
		audiences, err := models.IssueAudiences(ctx, issue, rm.users)
		if err != nil {
			return err
		}
		for _, audience := range audiences {
			if err := rm.tell(ctx, audience.Users, eventType, sentIssue{IssueDetails: audience.Issue}); err != nil {
				return err
			}
		}
	}

	return nil
}

func (rm room) feed(ctx context.Context, issue models.Issue) error {
	users, err := models.IssueViewers(ctx, issue.WorkspaceID, issue.TeamID, issue.CreatedByID, rm.users)
	if err != nil {
		return err
	}

	return rm.tell(ctx, users, "issue:feed-updated", feedChanged{IssueID: issue.ID})
}

func issue(ctx context.Context, id uuid.UUID) (models.Issue, bool, error) {
	found, err := model.Query[models.Issue]().WhereEq("id", id).First(ctx)
	if db.IsNotFound(err) {
		return found, false, nil
	}

	return found, err == nil, err
}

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

// PublishIssueCreated also tells of the issues above the new one, which have a
// sub-issue more.
func PublishIssueCreated(ctx context.Context, e events.IssueCreated) error {
	return told(ctx, e.WorkspaceID, func(rm room) error {
		created, found, err := issue(ctx, e.IssueID)
		if err != nil || !found {
			return err
		}
		if err := rm.issues(ctx, "issue:created", []models.Issue{created}); err != nil {
			return err
		}
		parents, err := above(ctx, created.ParentIssueID)
		if err != nil {
			return err
		}

		return rm.issues(ctx, "issue:updated", parents)
	})
}

// PublishIssueChanged tells the people of the team an issue has left that it
// has gone from there: some of them can't see it any more, and for the rest it
// is in a new place.
func PublishIssueChanged(ctx context.Context, e events.IssueChanged) error {
	return told(ctx, e.WorkspaceID, func(rm room) error {
		changed, found, err := issue(ctx, e.IssueID)
		if err != nil || !found {
			return err
		}

		if e.FromTeamID != nil {
			users, err := models.IssueViewers(ctx, changed.WorkspaceID, *e.FromTeamID, changed.CreatedByID, rm.users)
			if err != nil {
				return err
			}
			gone := removed{ID: changed.ID, TeamID: *e.FromTeamID, WorkspaceID: changed.WorkspaceID}
			if err := rm.tell(ctx, users, "issue:deleted", gone); err != nil {
				return err
			}
		}
		if err := rm.issues(ctx, "issue:updated", []models.Issue{changed}); err != nil {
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
		if err := rm.issues(ctx, "issue:updated", related); err != nil {
			return err
		}

		return rm.feed(ctx, changed)
	})
}

// PublishIssueDeleted also tells of the issues that had it as their parent and
// are top-level now, and of the issues above it.
func PublishIssueDeleted(ctx context.Context, e events.IssueDeleted) error {
	return told(ctx, e.WorkspaceID, func(rm room) error {
		users, err := models.IssueViewers(ctx, e.WorkspaceID, e.TeamID, e.CreatedByID, rm.users)
		if err != nil {
			return err
		}
		gone := removed{ID: e.IssueID, TeamID: e.TeamID, WorkspaceID: e.WorkspaceID}
		if err := rm.tell(ctx, users, "issue:deleted", gone); err != nil {
			return err
		}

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

		return rm.issues(ctx, "issue:updated", slices.Concat(left, parents))
	})
}

func PublishIssueFeedChanged(ctx context.Context, e events.IssueFeedChanged) error {
	return told(ctx, e.WorkspaceID, func(rm room) error {
		changed, found, err := issue(ctx, e.IssueID)
		if err != nil || !found {
			return err
		}

		return rm.feed(ctx, changed)
	})
}

// PublishNotifications tells each person of the notifications that are theirs,
// as long as they may still see the issue or sprint they are about.
func PublishNotifications(ctx context.Context, e events.NotificationsCreated) error {
	return told(ctx, e.WorkspaceID, func(rm room) error {
		records, err := model.Query[models.Notification]().
			WhereIn("id", e.IDs).
			WhereIn("recipient_id", rm.users).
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

		// Who may read about each issue and sprint that the records are on.
		recipients := map[string][]uuid.UUID{}
		subjects := map[string]models.Subject{}
		for _, record := range records {
			path := record.Path()
			subjects[path] = record.Subject
			if !slices.Contains(recipients[path], record.RecipientID) {
				recipients[path] = append(recipients[path], record.RecipientID)
			}
		}
		mayRead := map[string][]uuid.UUID{}
		for path, among := range recipients {
			mayRead[path], err = readers(ctx, subjects[path], among)
			if err != nil {
				return err
			}
		}

		for _, notification := range details {
			if !slices.Contains(mayRead[notification.Path()], notification.RecipientID) {
				continue
			}
			if err := rm.tell(ctx, []uuid.UUID{notification.RecipientID}, "notification", notification); err != nil {
				return err
			}
		}

		return nil
	})
}

func readers(ctx context.Context, subject models.Subject, among []uuid.UUID) ([]uuid.UUID, error) {
	if subject.SprintID != nil {
		sprint, err := model.Query[models.Sprint]().WhereEq("id", *subject.SprintID).First(ctx)
		if db.IsNotFound(err) {
			return nil, nil
		}
		if err != nil {
			return nil, err
		}

		return sprint.Viewers(ctx, among)
	}

	about, found, err := issue(ctx, *subject.IssueID)
	if err != nil || !found {
		return nil, err
	}

	return models.IssueViewers(ctx, about.WorkspaceID, about.TeamID, about.CreatedByID, among)
}

func PublishSprintFeedChanged(ctx context.Context, e events.SprintFeedChanged) error {
	return told(ctx, e.WorkspaceID, func(rm room) error {
		sprint, err := model.Query[models.Sprint]().WhereEq("id", e.SprintID).First(ctx)
		if db.IsNotFound(err) {
			return nil
		}
		if err != nil {
			return err
		}
		users, err := sprint.Viewers(ctx, rm.users)
		if err != nil {
			return err
		}

		return rm.tell(ctx, users, "sprint:feed-updated", sprintFeedChanged{SprintID: sprint.ID})
	})
}

// PublishSprintChanged: a draft is its creator's alone, so when a sprint
// becomes one, everyone else is told it has gone.
func PublishSprintChanged(ctx context.Context, e events.SprintChanged) error {
	return told(ctx, e.WorkspaceID, func(rm room) error {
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
		users, err := models.TeamViewers(ctx, sprint.WorkspaceID, sprint.TeamID, rm.users)
		if err != nil {
			return err
		}

		if !draft {
			return rm.tell(ctx, users, "sprint:upserted", sprint)
		}

		if !e.WasPrivate {
			gone := sprintRemoved{ID: sprint.ID, TeamID: sprint.TeamID}
			if err := rm.tell(ctx, others(users, sprint.CreatedByID), "sprint:removed", gone); err != nil {
				return err
			}
		}

		return rm.tell(ctx, creator(users, sprint.CreatedByID), "sprint:upserted", sprint)
	})
}

func PublishSprintDeleted(ctx context.Context, e events.SprintDeleted) error {
	return told(ctx, e.WorkspaceID, func(rm room) error {
		users, err := models.TeamViewers(ctx, e.WorkspaceID, e.TeamID, rm.users)
		if err != nil {
			return err
		}
		if e.WasPrivate {
			users = creator(users, e.CreatedByID)
		}

		return rm.tell(ctx, users, "sprint:removed", sprintRemoved{ID: e.SprintID, TeamID: e.TeamID})
	})
}

func creator(users []uuid.UUID, createdByID *uuid.UUID) []uuid.UUID {
	return slices.DeleteFunc(slices.Clone(users), func(id uuid.UUID) bool {
		return createdByID == nil || id != *createdByID
	})
}

func others(users []uuid.UUID, createdByID *uuid.UUID) []uuid.UUID {
	return slices.DeleteFunc(slices.Clone(users), func(id uuid.UUID) bool {
		return createdByID != nil && id == *createdByID
	})
}
