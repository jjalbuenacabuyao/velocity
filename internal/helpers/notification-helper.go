package helpers

import (
	"context"
	"fmt"
	"log/slog"

	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/realtime"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
)

// Notifier records notifications and pushes them to their recipients.
type Notifier struct {
	issueSubscriberRepo *repository.IssueSubscriberRepo
	notificationRepo    *repository.NotificationRepo
	hub                 *realtime.Hub
}

func NewNotifier(
	issueSubscriberRepo *repository.IssueSubscriberRepo,
	notificationRepo *repository.NotificationRepo,
	hub *realtime.Hub,
) *Notifier {
	return &Notifier{
		issueSubscriberRepo: issueSubscriberRepo,
		notificationRepo:    notificationRepo,
		hub:                 hub,
	}
}

func (nt *Notifier) NotifySubscribers(ctx context.Context, issue domain.Issue, actor domain.User, notifType domain.NotificationType, message string) {
	nt.NotifySubscribersMulti(ctx, issue, actor, notifType, []string{message})
}

// NotifySubscribersMulti notifies every subscriber about several messages at
// once. An update touching many fields produces one message per changed field,
// so this loads the subscriber list once and inserts the whole batch in a
// single round trip rather than repeating both per message.
func (nt *Notifier) NotifySubscribersMulti(ctx context.Context, issue domain.Issue, actor domain.User, notifType domain.NotificationType, messages []string) {
	if len(messages) == 0 {
		return
	}

	subscriberIDs, err := nt.issueSubscriberRepo.GetIssueSubscriberIDs(ctx, issue.ID)
	if err != nil {
		slog.Error("failed to load issue subscribers", "issueID", issue.ID, "err", err)
		return
	}

	notifications := make([]domain.Notification, 0, len(subscriberIDs)*len(messages))
	for _, subscriberID := range subscriberIDs {
		if subscriberID == actor.ID {
			continue
		}

		for _, message := range messages {
			n := domain.Notification{
				RecipientID: subscriberID,
				IssueID:     issue.ID,
				ActorID:     &actor.ID,
				Type:        notifType,
				Message:     issueNotificationMessage(issue.IssueKey, actor.FirstName, actor.LastName, message),
			}
			n.CreatedByID = actor.ID
			notifications = append(notifications, n)
		}
	}

	if len(notifications) == 0 {
		return
	}

	created, err := nt.notificationRepo.CreateNotifications(ctx, notifications)
	if err != nil {
		slog.Error("failed to create notifications", "issueID", issue.ID, "err", err)
		return
	}

	nt.publishNotifications(created, issue, actor)
}

func (nt *Notifier) NotifyAssignee(ctx context.Context, issue domain.Issue, actor domain.User, assignee domain.User) {
	if assignee.ID == actor.ID {
		return
	}

	n := domain.Notification{
		RecipientID: assignee.ID,
		IssueID:     issue.ID,
		ActorID:     &actor.ID,
		Type:        domain.NotificationTypeActivity,
		Message:     assignmentNotificationMessage(issue.IssueKey, actor.FirstName, actor.LastName),
	}
	n.CreatedByID = actor.ID

	created, err := nt.notificationRepo.CreateNotifications(ctx, []domain.Notification{n})
	if err != nil {
		slog.Error("failed to create assignment notification", "issueID", issue.ID, "err", err)
		return
	}

	nt.publishNotifications(created, issue, actor)
}

func issueNotificationMessage(issueKey, firstName, lastName, message string) string {
	return fmt.Sprintf("%s: %s %s %s", issueKey, firstName, lastName, message)
}

func assignmentNotificationMessage(issueKey, firstName, lastName string) string {
	return fmt.Sprintf("%s was assigned to you by %s %s", issueKey, firstName, lastName)
}

func (nt *Notifier) publishNotifications(notifications []domain.Notification, issue domain.Issue, actor domain.User) {
	for _, n := range notifications {
		n = hydrateNotification(n, issue, actor)
		nt.hub.PublishToUserInWorkspace(n.RecipientID, issue.WorkspaceID, "notification", n)
	}
}

func hydrateNotification(notification domain.Notification, issue domain.Issue, actor domain.User) domain.Notification {
	notification.Issue = issue
	notification.Actor = &actor
	return notification
}
