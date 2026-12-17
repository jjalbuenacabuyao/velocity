package models

import (
	"context"
	"fmt"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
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

	return model.InsertMany(ctx, notifications)
}

// NotifyAssignee tells a user that the actor gave them the issue.
func (i *Issue) NotifyAssignee(ctx context.Context, actor *User, assigneeID uuid.UUID) error {
	if assigneeID == actor.ID {
		return nil
	}

	notification := i.notification(actor, assigneeID, NotificationActivity,
		fmt.Sprintf("%s was assigned to you by %s %s", i.IssueKey, actor.FirstName, actor.LastName))

	return model.Create(ctx, &notification)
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
