package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/model"
)

// ActivityField says what part of an issue or a sprint an activity is about. The
// numbers are the client's.
type ActivityField int

const (
	ActivityTitle ActivityField = iota
	ActivityDescription
	ActivityStatus
	ActivityAssignee
	ActivityPriority
	ActivityStartDate
	ActivityDueDate
	ActivityProject
	ActivitySprint
	ActivityTeam
	ActivityTags
	ActivityCreated
	ActivityDependency
	ActivityCapacity
	ActivityIssues
	ActivityMilestone
	ActivityCustomField
)

type Activity struct {
	ID uuid.UUID `json:"id"`
	Subject
	// RelatedIssueID is the issue a sprint's entry names, which not everyone may
	// read of.
	RelatedIssueID *uuid.UUID    `json:"-"`
	CreatedByID    *uuid.UUID    `json:"createdById"`
	ActivityField  ActivityField `json:"activityField"`
	Message        string        `json:"message"`
	CreatedAt      time.Time     `json:"createdAt"`
	UpdatedAt      time.Time     `json:"updatedAt"`
}

type Change struct {
	Field   ActivityField
	Message string
	// Issue is the one that joined or left a sprint.
	Issue *Issue
	// Told are the people who hear of the change another way, so that they
	// aren't also told as followers.
	Told []uuid.UUID
}

func (c Change) relatedIssueID() *uuid.UUID {
	if c.Issue == nil {
		return nil
	}

	id := c.Issue.ID

	return &id
}

func (i *Issue) Record(ctx context.Context, userID uuid.UUID, changes ...Change) error {
	return record(ctx, i.Subject(), &userID, changes)
}

// Record adds to the sprint's history. A nil user stands for one whose account
// is being deleted.
func (s *Sprint) Record(ctx context.Context, userID *uuid.UUID, changes ...Change) error {
	return record(ctx, s.Subject(), userID, changes)
}

func record(ctx context.Context, subject Subject, userID *uuid.UUID, changes []Change) error {
	for _, change := range changes {
		err := model.Create(ctx, &Activity{
			Subject:        subject,
			RelatedIssueID: change.relatedIssueID(),
			CreatedByID:    userID,
			ActivityField:  change.Field,
			Message:        automated(ctx, change.Message),
		})
		if err != nil {
			return err
		}
	}

	return nil
}
