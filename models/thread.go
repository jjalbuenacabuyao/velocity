package models

import (
	"context"
	"uuid"

	"app/events"
)

// Subject is what a comment, a file, a history entry or a notification is on:
// an issue or a sprint, never both.
type Subject struct {
	IssueID  *uuid.UUID `json:"issueId"`
	SprintID *uuid.UUID `json:"sprintId"`
}

func IssueSubject(id uuid.UUID) Subject { return Subject{IssueID: &id} }

func SprintSubject(id uuid.UUID) Subject { return Subject{SprintID: &id} }

// Column is the column and value that pick out the subject's rows.
func (s Subject) Column() (string, uuid.UUID) {
	if s.SprintID != nil {
		return "sprint_id", *s.SprintID
	}

	return "issue_id", *s.IssueID
}

// Path is the subject's part of its API routes.
func (s Subject) Path() string {
	if s.SprintID != nil {
		return "sprints/" + s.SprintID.String()
	}

	return "issues/" + s.IssueID.String()
}

// Thread is an issue or a sprint as something with comments, files, a history
// and followers.
type Thread interface {
	Subject() Subject
	Noun() string
	FeedChanged() any
	Viewers(ctx context.Context, among []uuid.UUID) ([]uuid.UUID, error)
	NotifyFollowers(ctx context.Context, actor *User, kind NotificationType, changes ...Change) error
	Notify(ctx context.Context, actor *User, kind NotificationType, message string, recipients ...uuid.UUID) error
	Subscribe(ctx context.Context, userID uuid.UUID) error
	Unsubscribe(ctx context.Context, userID uuid.UUID) error
	SubscribedBy(ctx context.Context, userID uuid.UUID) (bool, error)
}

func (i *Issue) Subject() Subject { return IssueSubject(i.ID) }

func (i *Issue) Noun() string { return "issue" }

func (i *Issue) FeedChanged() any {
	return events.IssueFeedChanged{WorkspaceID: i.WorkspaceID, IssueID: i.ID}
}

func (s *Sprint) Subject() Subject { return SprintSubject(s.ID) }

func (s *Sprint) Noun() string { return "sprint" }

func (s *Sprint) FeedChanged() any {
	return events.SprintFeedChanged{WorkspaceID: s.WorkspaceID, SprintID: s.ID}
}
