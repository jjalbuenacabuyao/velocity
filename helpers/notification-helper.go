package helpers

import (
	"context"
	"fmt"
	"log/slog"

	"github.com/jjalbuenacabuyao/velocity/models"
	"github.com/jjalbuenacabuyao/velocity/realtime"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

func NotifySubscribers(ctx context.Context, issue models.Issue, actor models.User, notifType models.NotificationType, message string) {
	subscriberIDs, err := repo.GetIssueSubscriberIDs(ctx, issue.ID)
	if err != nil {
		slog.Error("failed to load issue subscribers", "issueID", issue.ID, "err", err)
		return
	}

	notifications := make([]models.Notification, 0, len(subscriberIDs))
	for _, subscriberID := range subscriberIDs {
		if subscriberID == actor.ID {
			continue
		}

		n := models.Notification{
			RecipientID: subscriberID,
			IssueID:     issue.ID,
			ActorID:     &actor.ID,
			Type:        notifType,
			Message:     issueNotificationMessage(issue.IssueKey, actor.FirstName, actor.LastName, message),
		}
		n.CreatedByID = actor.ID
		notifications = append(notifications, n)
	}

	if len(notifications) == 0 {
		return
	}

	created, err := repo.CreateNotifications(ctx, notifications)
	if err != nil {
		slog.Error("failed to create notifications", "issueID", issue.ID, "err", err)
		return
	}

	publishNotifications(created, issue, actor)
}

func NotifyAssignee(ctx context.Context, issue models.Issue, actor models.User, assignee models.User) {
	if assignee.ID == actor.ID {
		return
	}

	n := models.Notification{
		RecipientID: assignee.ID,
		IssueID:     issue.ID,
		ActorID:     &actor.ID,
		Type:        models.NotificationTypeActivity,
		Message:     assignmentNotificationMessage(issue.IssueKey, actor.FirstName, actor.LastName),
	}
	n.CreatedByID = actor.ID

	created, err := repo.CreateNotifications(ctx, []models.Notification{n})
	if err != nil {
		slog.Error("failed to create assignment notification", "issueID", issue.ID, "err", err)
		return
	}

	publishNotifications(created, issue, actor)
}

func issueNotificationMessage(issueKey, firstName, lastName, message string) string {
	return fmt.Sprintf("%s: %s %s %s", issueKey, firstName, lastName, message)
}

func assignmentNotificationMessage(issueKey, firstName, lastName string) string {
	return fmt.Sprintf("%s was assigned to you by %s %s", issueKey, firstName, lastName)
}

func publishNotifications(notifications []models.Notification, issue models.Issue, actor models.User) {
	for _, n := range notifications {
		n = hydrateNotification(n, issue, actor)
		realtime.DefaultHub.PublishToUserInWorkspace(n.RecipientID, issue.WorkspaceID, "notification", n)
	}
}

func hydrateNotification(notification models.Notification, issue models.Issue, actor models.User) models.Notification {
	notification.Issue = issue
	notification.Actor = &actor
	return notification
}
