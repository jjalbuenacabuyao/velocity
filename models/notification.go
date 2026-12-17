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

// Notification tells a user that something happened on an issue they follow.
type Notification struct {
	ID          uuid.UUID        `json:"id"`
	WorkspaceID uuid.UUID        `json:"-"`
	RecipientID uuid.UUID        `json:"recipientId"`
	IssueID     uuid.UUID        `json:"issueId"`
	ActorID     *uuid.UUID       `json:"actorId"`
	Type        NotificationType `json:"type"`
	Message     string           `json:"message"`
	ReadAt      *time.Time       `json:"readAt"`
	CreatedAt   time.Time        `json:"createdAt"`
	UpdatedAt   time.Time        `json:"updatedAt"`
}

// NotifyFollowers tells everyone who follows the issue, except the actor, what
// the actor did. Each message becomes one notification for each of them. It
// leaves out people who have left the workspace since they followed the issue.
func (i *Issue) NotifyFollowers(ctx context.Context, actor *User, kind NotificationType, messages ...string) error {
	if len(messages) == 0 {
		return nil
	}

	recipients, err := db.Table("issue_subscribers").
		WhereEq("issue_id", i.ID).
		Where("user_id", "!=", actor.ID).
		WhereIn("user_id", db.Table("workspace_user").WhereEq("workspace_id", i.WorkspaceID).Select("user_id")).
		Pluck[uuid.UUID](ctx, "user_id")
	if err != nil {
		return err
	}

	notifications := make([]Notification, 0, len(recipients)*len(messages))
	for _, recipient := range recipients {
		for _, message := range messages {
			notifications = append(notifications, i.notification(actor, recipient, kind,
				fmt.Sprintf("%s: %s %s %s", i.IssueKey, actor.FirstName, actor.LastName, message)))
		}
	}

	if err := model.CreateMany(ctx, notifications); err != nil {
		return err
	}

	return announce(ctx, notifications)
}

// NotifyAssignee tells a user that the actor gave them the issue.
func (i *Issue) NotifyAssignee(ctx context.Context, actor *User, assigneeID uuid.UUID) error {
	if assigneeID == actor.ID {
		return nil
	}

	notification := i.notification(actor, assigneeID, NotificationActivity,
		fmt.Sprintf("%s was assigned to you by %s %s", i.IssueKey, actor.FirstName, actor.LastName))

	if err := model.Create(ctx, &notification); err != nil {
		return err
	}

	return announce(ctx, []Notification{notification})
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
		IssueID:     i.ID,
		ActorID:     &actor.ID,
		Type:        kind,
		Message:     message,
	}
}

// NotificationIssue is the part of an issue that a notification shows.
type NotificationIssue struct {
	ID       uuid.UUID `json:"id"`
	IssueKey string    `json:"issueKey"`
	Title    string    `json:"title"`
	TeamID   uuid.UUID `json:"teamId"`
}

// NotificationDetails is how the API describes a notification: with its issue
// and who did it.
type NotificationDetails struct {
	Notification
	Read  bool               `json:"read"`
	Issue *NotificationIssue `json:"issue"`
	Actor *Author            `json:"actor"`
}

// DescribeNotifications adds to each notification its issue and who did it.
func DescribeNotifications(ctx context.Context, records []Notification) ([]NotificationDetails, error) {
	issueIDs := make([]uuid.UUID, len(records))
	actorIDs := make([]*uuid.UUID, len(records))
	for i, record := range records {
		issueIDs[i], actorIDs[i] = record.IssueID, record.ActorID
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
	authorOf, err := Authors(ctx, actorIDs)
	if err != nil {
		return nil, err
	}

	described := make([]NotificationDetails, len(records))
	for i, record := range records {
		described[i] = NotificationDetails{Notification: record, Read: record.ReadAt != nil}
		if found, ok := issues[record.IssueID]; ok {
			described[i].Issue = &NotificationIssue{ID: found.ID, IssueKey: found.IssueKey, Title: found.Title, TeamID: found.TeamID}
		}
		if record.ActorID != nil {
			author := authorOf(record.ActorID)
			described[i].Actor = &author
		}
	}

	return described, nil
}
