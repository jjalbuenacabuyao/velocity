package models

import (
	"context"
	"fmt"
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
// the actor did. Each message becomes one notification for each of them. It
// leaves out people who have left the workspace since they followed the issue.
func (i *Issue) NotifyFollowers(ctx context.Context, actor *User, kind NotificationType, messages ...string) error {
	if len(messages) == 0 {
		return nil
	}

	recipients, err := followers(ctx, "issue_subscribers", i.Subject(), i.WorkspaceID, actor.ID)
	if err != nil {
		return err
	}

	notifications := make([]Notification, 0, len(recipients)*len(messages))
	for _, recipient := range recipients {
		for _, message := range messages {
			notifications = append(notifications, i.notification(actor, recipient, kind,
				automated(ctx, fmt.Sprintf("%s: %s %s %s", i.IssueKey, actor.FirstName, actor.LastName, message))))
		}
	}

	if err := model.CreateMany(ctx, notifications); err != nil {
		return err
	}

	return announce(ctx, notifications)
}

func (i *Issue) NotifyAssignee(ctx context.Context, actor *User, assigneeID uuid.UUID) error {
	if assigneeID == actor.ID {
		return nil
	}

	notification := i.notification(actor, assigneeID, NotificationActivity,
		automated(ctx, fmt.Sprintf("%s was assigned to you by %s %s", i.IssueKey, actor.FirstName, actor.LastName)))

	if err := model.Create(ctx, &notification); err != nil {
		return err
	}

	return announce(ctx, []Notification{notification})
}

// NotifyFollowers is the sprint's counterpart of the issue's.
func (s *Sprint) NotifyFollowers(ctx context.Context, actor *User, kind NotificationType, messages ...string) error {
	changes := make([]Change, len(messages))
	for i, message := range messages {
		changes[i] = Change{Message: message}
	}

	return s.NotifyChanges(ctx, actor, kind, changes...)
}

// NotifyChanges leaves out followers who may no longer see the sprint, and for
// a change that names an issue, those who may not read of that issue.
func (s *Sprint) NotifyChanges(ctx context.Context, actor *User, kind NotificationType, changes ...Change) error {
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
			notifications = append(notifications, Notification{
				WorkspaceID:    s.WorkspaceID,
				RecipientID:    reader,
				Subject:        s.Subject(),
				RelatedIssueID: change.relatedIssueID(),
				ActorID:        &actor.ID,
				Type:           kind,
				Message:        fmt.Sprintf("%s: %s %s %s", s.Title, actor.FirstName, actor.LastName, change.Message),
			})
		}
	}
	if len(notifications) == 0 {
		return nil
	}

	if err := model.CreateMany(ctx, notifications); err != nil {
		return err
	}

	return announce(ctx, notifications)
}

func followers(ctx context.Context, table string, subject Subject, workspaceID, actorID uuid.UUID) ([]uuid.UUID, error) {
	return db.Table(table).
		WhereEq(subject.Column()).
		Where("user_id", "!=", actorID).
		WhereIn("user_id", db.Table("workspace_user").WhereEq("workspace_id", workspaceID).Select("user_id")).
		Pluck[uuid.UUID](ctx, "user_id")
}

// announce lets the listeners know that the notifications are saved, which they
// hear once the transaction commits.
func announce(ctx context.Context, notifications []Notification) error {
	if len(notifications) == 0 {
		return nil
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
