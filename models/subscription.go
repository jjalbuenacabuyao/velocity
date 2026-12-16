package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
)

// Subscribe makes the user follow the issue. Following twice is fine.
func (i *Issue) Subscribe(ctx context.Context, userID uuid.UUID) error {
	_, err := db.Table("issue_subscribers").InsertOrIgnore(ctx, db.Values{
		"issue_id":   i.ID,
		"user_id":    userID,
		"created_at": time.Now().UTC(),
	})

	return err
}

func (i *Issue) Unsubscribe(ctx context.Context, userID uuid.UUID) error {
	_, err := db.Table("issue_subscribers").
		WhereEq("issue_id", i.ID).
		WhereEq("user_id", userID).
		Delete(ctx)

	return err
}

// SubscribedBy reports whether the user follows the issue. Its assignee
// always does.
func (i *Issue) SubscribedBy(ctx context.Context, userID uuid.UUID) (bool, error) {
	if i.AssigneeID != nil && *i.AssigneeID == userID {
		return true, nil
	}

	return db.Table("issue_subscribers").
		WhereEq("issue_id", i.ID).
		WhereEq("user_id", userID).
		Exists(ctx)
}
