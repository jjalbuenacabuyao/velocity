package helpers

import (
	"context"
	"log"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
	"github.com/jjalbuenacabuyao/velocity/realtime"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

// NotifySubscribers persists a notification for every subscriber of issueID
// (excluding actorID, the person who triggered the event) and pushes each one
// to that recipient's live SSE connection, if any. It logs and returns
// without erroring the caller's request, since notification delivery is
// best-effort and shouldn't fail the write it's attached to.
func NotifySubscribers(ctx context.Context, issueID uuid.UUID, actorID uuid.UUID, notifType models.NotificationType, message string) {
	subscriberIDs, err := repo.GetIssueSubscriberIDs(ctx, issueID)
	if err != nil {
		log.Printf("failed to load subscribers for issue %s: %v", issueID, err)
		return
	}

	notifications := make([]models.Notification, 0, len(subscriberIDs))
	for _, subscriberID := range subscriberIDs {
		if subscriberID == actorID {
			continue
		}

		n := models.Notification{
			RecipientID: subscriberID,
			IssueID:     issueID,
			ActorID:     &actorID,
			Type:        notifType,
			Message:     message,
		}
		n.CreatedByID = actorID
		notifications = append(notifications, n)
	}

	if len(notifications) == 0 {
		return
	}

	created, err := repo.CreateNotifications(ctx, notifications)
	if err != nil {
		log.Printf("failed to create notifications for issue %s: %v", issueID, err)
		return
	}

	for _, n := range created {
		realtime.DefaultHub.PublishToUser(n.RecipientID, "notification", n)
	}
}
