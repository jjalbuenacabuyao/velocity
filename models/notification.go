package models

import (
	"context"
	"fmt"
	"slices"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"

	"app/events"
)

type NotificationType string

const (
	NotificationComment  NotificationType = "comment"
	NotificationActivity NotificationType = "activity"
	NotificationMention  NotificationType = "mention"
	// NotificationReminder is nobody's doing, so it has no actor.
	NotificationReminder NotificationType = "reminder"
)

type Notification struct {
	ID          uuid.UUID `json:"id"`
	WorkspaceID uuid.UUID `json:"-"`
	RecipientID uuid.UUID `json:"recipientId"`
	Subject
	// RelatedIssueID is the issue a sprint's notification names, which not
	// everyone may read of.
	RelatedIssueID *uuid.UUID       `json:"-"`
	ActorID        *uuid.UUID       `json:"actorId"`
	Type           NotificationType `json:"type"`
	Message        string           `json:"message"`
	ReadAt         *time.Time       `json:"readAt"`
	CreatedAt      time.Time        `json:"createdAt"`
	UpdatedAt      time.Time        `json:"updatedAt"`
}

// NotifyFollowers tells everyone who follows the issue, except the actor, what
// the actor did. Each change becomes one notification for each of them. It
// leaves out people who have left the workspace since they followed the issue.
func (i *Issue) NotifyFollowers(ctx context.Context, actor *User, kind NotificationType, changes ...Change) error {
	if len(changes) == 0 {
		return nil
	}

	recipients, err := followers(ctx, "issue_subscribers", i.Subject(), i.WorkspaceID, actor.ID)
	if err != nil {
		return err
	}

	notifications := make([]Notification, 0, len(recipients)*len(changes))
	for _, recipient := range recipients {
		for _, change := range changes {
			if !slices.Contains(change.Told, recipient) {
				notifications = append(notifications, i.notification(actor, recipient, kind, i.told(ctx, actor, change.Message)))
			}
		}
	}

	return deliver(ctx, notifications)
}

// Notify tells the recipients what the actor did, whether or not they follow
// the issue. The caller has checked that they may see it.
func (i *Issue) Notify(ctx context.Context, actor *User, kind NotificationType, message string, recipients ...uuid.UUID) error {
	notifications := make([]Notification, len(recipients))
	for n, recipient := range recipients {
		notifications[n] = i.notification(actor, recipient, kind, i.told(ctx, actor, message))
	}

	return deliver(ctx, notifications)
}

func (i *Issue) told(ctx context.Context, actor *User, message string) string {
	return automated(ctx, fmt.Sprintf("%s: %s %s %s", i.IssueKey, actor.FirstName, actor.LastName, message))
}

func (i *Issue) NotifyAssignee(ctx context.Context, actor *User, assigneeID uuid.UUID) error {
	if assigneeID == actor.ID {
		return nil
	}

	notification := i.notification(actor, assigneeID, NotificationActivity,
		automated(ctx, fmt.Sprintf("%s was assigned to you by %s %s", i.IssueKey, actor.FirstName, actor.LastName)))

	return deliver(ctx, []Notification{notification})
}

// NotifyFollowers is the sprint's counterpart of the issue's. It leaves out
// followers who may no longer see the sprint, and for a change that names an
// issue, those who may not read of that issue.
func (s *Sprint) NotifyFollowers(ctx context.Context, actor *User, kind NotificationType, changes ...Change) error {
	if len(changes) == 0 {
		return nil
	}

	subscribers, err := followers(ctx, "sprint_subscribers", s.Subject(), s.WorkspaceID, actor.ID)
	if err != nil {
		return err
	}
	recipients, err := s.Viewers(ctx, subscribers)
	if err != nil {
		return err
	}

	var notifications []Notification
	for _, change := range changes {
		readers := recipients
		if change.Issue != nil {
			// The sprint's team, not the issue's: it may just have moved on.
			readers, err = IssueViewers(ctx, s.WorkspaceID, s.TeamID, change.Issue.CreatedByID, recipients)
			if err != nil {
				return err
			}
		}
		for _, reader := range readers {
			if slices.Contains(change.Told, reader) {
				continue
			}
			notification := s.notification(actor, reader, kind, change.Message)
			notification.RelatedIssueID = change.relatedIssueID()
			notifications = append(notifications, notification)
		}
	}

	return deliver(ctx, notifications)
}

// Notify is the sprint's counterpart of the issue's.
func (s *Sprint) Notify(ctx context.Context, actor *User, kind NotificationType, message string, recipients ...uuid.UUID) error {
	notifications := make([]Notification, len(recipients))
	for i, recipient := range recipients {
		notifications[i] = s.notification(actor, recipient, kind, message)
	}

	return deliver(ctx, notifications)
}

func (s *Sprint) notification(actor *User, recipient uuid.UUID, kind NotificationType, message string) Notification {
	return Notification{
		WorkspaceID: s.WorkspaceID,
		RecipientID: recipient,
		Subject:     s.Subject(),
		ActorID:     &actor.ID,
		Type:        kind,
		Message:     fmt.Sprintf("%s: %s %s %s", s.Title, actor.FirstName, actor.LastName, message),
	}
}

func followers(ctx context.Context, table string, subject Subject, workspaceID, actorID uuid.UUID) ([]uuid.UUID, error) {
	return db.Table(table).
		WhereEq(subject.Column()).
		Where("user_id", "!=", actorID).
		WhereIn("user_id", db.Table("workspace_user").WhereEq("workspace_id", workspaceID).Select("user_id")).
		Pluck[uuid.UUID](ctx, "user_id")
}

// deliver saves the notifications and lets the listeners know of them, which
// they hear once the transaction commits.
func deliver(ctx context.Context, notifications []Notification) error {
	if len(notifications) == 0 {
		return nil
	}
	if err := model.CreateMany(ctx, notifications); err != nil {
		return err
	}

	ids := make([]uuid.UUID, len(notifications))
	for i, notification := range notifications {
		ids[i] = notification.ID
	}

	return event.Dispatch(ctx, events.NotificationsCreated{WorkspaceID: notifications[0].WorkspaceID, IDs: ids})
}

func (i *Issue) notification(actor *User, recipient uuid.UUID, kind NotificationType, message string) Notification {
	return Notification{
		WorkspaceID: i.WorkspaceID,
		RecipientID: recipient,
		Subject:     i.Subject(),
		ActorID:     &actor.ID,
		Type:        kind,
		Message:     message,
	}
}

// NotificationsFor is the user's notifications about what they may still see:
// the same rules as policies.ViewIssue, VisibleSprints and Visibility.Scope.
func (w *Workspace) NotificationsFor(user *User, visibility Visibility) *model.Builder[Notification] {
	query := model.Query[Notification]().
		WhereEq("workspace_id", w.ID).
		WhereEq("recipient_id", user.ID).
		WhereRaw("sprint_id is null or sprint_id in (select id from sprints where "+SprintNotHidden+")",
			user.ID, SprintDraft)
	if visibility.All {
		return query
	}

	seen := visibility.Scope(db.Table("issues").WhereEq("issues.workspace_id", w.ID)).Select("issues.id")
	teams := slices.Concat(visibility.Teams, visibility.ReporterTeams)
	sprints := db.Table("sprints").WhereIn("team_id", teams).Select("id")
	reporting := db.Table("sprints").WhereIn("team_id", visibility.ReporterTeams).Select("id")
	own := db.Table("issues").WhereEq("created_by_id", user.ID).Select("id")

	return query.
		WhereGroup(func(q *model.Builder[Notification]) *model.Builder[Notification] {
			return q.WhereIn("issue_id", seen).OrWhereGroup(func(q *model.Builder[Notification]) *model.Builder[Notification] {
				return q.WhereIn("sprint_id", sprints)
			})
		}).
		// A sprint's notification that names an issue: a reporter reads of their
		// own issues only.
		WhereGroup(func(q *model.Builder[Notification]) *model.Builder[Notification] {
			return q.WhereNull("related_issue_id").
				OrWhereGroup(func(q *model.Builder[Notification]) *model.Builder[Notification] {
					return q.WhereNotIn("sprint_id", reporting)
				}).
				OrWhereGroup(func(q *model.Builder[Notification]) *model.Builder[Notification] {
					return q.WhereIn("related_issue_id", own)
				})
		})
}

type NotificationIssue struct {
	ID       uuid.UUID `json:"id"`
	IssueKey string    `json:"issueKey"`
	Title    string    `json:"title"`
	TeamID   uuid.UUID `json:"teamId"`
}

type NotificationSprint struct {
	ID     uuid.UUID `json:"id"`
	Title  string    `json:"title"`
	TeamID uuid.UUID `json:"teamId"`
}

type NotificationDetails struct {
	Notification
	Read   bool                `json:"read"`
	Issue  *NotificationIssue  `json:"issue"`
	Sprint *NotificationSprint `json:"sprint"`
	Actor  *Author             `json:"actor"`
}

func DescribeNotifications(ctx context.Context, records []Notification) ([]NotificationDetails, error) {
	var issueIDs, sprintIDs []uuid.UUID
	actorIDs := make([]*uuid.UUID, len(records))
	for i, record := range records {
		if record.IssueID != nil {
			issueIDs = append(issueIDs, *record.IssueID)
		}
		if record.SprintID != nil {
			sprintIDs = append(sprintIDs, *record.SprintID)
		}
		actorIDs[i] = record.ActorID
	}

	issues := map[uuid.UUID]Issue{}
	if len(issueIDs) > 0 {
		found, err := model.Query[Issue]().WhereIn("id", issueIDs).Get(ctx)
		if err != nil {
			return nil, err
		}
		for _, found := range found {
			issues[found.ID] = found
		}
	}
	sprints := map[uuid.UUID]Sprint{}
	if len(sprintIDs) > 0 {
		found, err := model.Query[Sprint]().WhereIn("id", sprintIDs).Get(ctx)
		if err != nil {
			return nil, err
		}
		for _, found := range found {
			sprints[found.ID] = found
		}
	}
	authorOf, err := Authors(ctx, actorIDs)
	if err != nil {
		return nil, err
	}

	described := make([]NotificationDetails, len(records))
	for i, record := range records {
		described[i] = NotificationDetails{Notification: record, Read: record.ReadAt != nil}
		if record.IssueID != nil {
			if found, ok := issues[*record.IssueID]; ok {
				described[i].Issue = &NotificationIssue{ID: found.ID, IssueKey: found.IssueKey, Title: found.Title, TeamID: found.TeamID}
			}
		}
		if record.SprintID != nil {
			if found, ok := sprints[*record.SprintID]; ok {
				described[i].Sprint = &NotificationSprint{ID: found.ID, Title: found.Title, TeamID: found.TeamID}
			}
		}
		if record.ActorID != nil {
			author := authorOf(record.ActorID)
			described[i].Actor = &author
		}
	}

	return described, nil
}
