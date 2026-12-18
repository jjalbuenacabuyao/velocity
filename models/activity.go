package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/model"
)

// ActivityField says what part of an issue an activity is about. The numbers
// are the client's.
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
)

type Activity struct {
	ID            uuid.UUID     `json:"id"`
	IssueID       uuid.UUID     `json:"issueId"`
	CreatedByID   *uuid.UUID    `json:"createdById"`
	ActivityField ActivityField `json:"activityField"`
	Message       string        `json:"message"`
	CreatedAt     time.Time     `json:"createdAt"`
	UpdatedAt     time.Time     `json:"updatedAt"`
}

type Change struct {
	Field   ActivityField
	Message string
}

func (i *Issue) Record(ctx context.Context, userID uuid.UUID, changes ...Change) error {
	for _, change := range changes {
		err := model.Create(ctx, &Activity{
			IssueID:       i.ID,
			CreatedByID:   &userID,
			ActivityField: change.Field,
			Message:       change.Message,
		})
		if err != nil {
			return err
		}
	}

	return nil
}
