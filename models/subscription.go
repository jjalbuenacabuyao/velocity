package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
)

func (i *Issue) Subscribe(ctx context.Context, userID uuid.UUID) error {
	return subscribe(ctx, "issue_subscribers", i.Subject(), userID)
}

func (i *Issue) Unsubscribe(ctx context.Context, userID uuid.UUID) error {
	return unsubscribe(ctx, "issue_subscribers", i.Subject(), userID)
}

// SubscribedBy reports whether the user follows the issue. Its assignee
// always does.
func (i *Issue) SubscribedBy(ctx context.Context, userID uuid.UUID) (bool, error) {
	if i.AssigneeID != nil && *i.AssigneeID == userID {
		return true, nil
	}

	return subscribed(ctx, "issue_subscribers", i.Subject(), userID)
}

func (s *Sprint) Subscribe(ctx context.Context, userID uuid.UUID) error {
	return subscribe(ctx, "sprint_subscribers", s.Subject(), userID)
}

func (s *Sprint) Unsubscribe(ctx context.Context, userID uuid.UUID) error {
	return unsubscribe(ctx, "sprint_subscribers", s.Subject(), userID)
}

func (s *Sprint) SubscribedBy(ctx context.Context, userID uuid.UUID) (bool, error) {
	return subscribed(ctx, "sprint_subscribers", s.Subject(), userID)
}

func subscribe(ctx context.Context, table string, subject Subject, userID uuid.UUID) error {
	column, id := subject.Column()
	_, err := db.Table(table).InsertOrIgnore(ctx, db.Values{
		column:       id,
		"user_id":    userID,
		"created_at": time.Now().UTC(),
	})

	return err
}

func unsubscribe(ctx context.Context, table string, subject Subject, userID uuid.UUID) error {
	_, err := db.Table(table).
		WhereEq(subject.Column()).
		WhereEq("user_id", userID).
		Delete(ctx)

	return err
}

func subscribed(ctx context.Context, table string, subject Subject, userID uuid.UUID) (bool, error) {
	return db.Table(table).
		WhereEq(subject.Column()).
		WhereEq("user_id", userID).
		Exists(ctx)
}
