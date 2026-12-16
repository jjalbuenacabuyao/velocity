package models

import (
	"context"
	"uuid"

	"go.laravel.com/model"
)

// CreateWorkspaceDefaults gives a new workspace its starting statuses, sprint
// statuses, priority levels and tags.
func CreateWorkspaceDefaults(ctx context.Context, workspaceID, createdByID uuid.UUID) error {
	w, by := workspaceID, &createdByID

	err := model.CreateMany(ctx, []Status{
		{WorkspaceID: w, CreatedByID: by, Name: "Backlog", Order: "m", StatusType: StatusBacklog, Color: "gray"},
		{WorkspaceID: w, CreatedByID: by, Name: "In Progress", Order: "n", StatusType: StatusInProgress, Color: "amber"},
		{WorkspaceID: w, CreatedByID: by, Name: "Done", Order: "o", StatusType: StatusDone, Color: "green"},
		{WorkspaceID: w, CreatedByID: by, Name: "Cancelled", Order: "p", StatusType: StatusCancelled, Color: "red"},
		{WorkspaceID: w, CreatedByID: by, Name: "Duplicate", Order: "q", StatusType: StatusDuplicate, Color: "purple"},
	})
	if err != nil {
		return err
	}

	err = model.CreateMany(ctx, []SprintStatus{
		{WorkspaceID: w, CreatedByID: by, Name: "Draft", Order: "m", SprintStatusType: SprintDraft, Color: "gray"},
		{WorkspaceID: w, CreatedByID: by, Name: "Planning", Order: "n", SprintStatusType: SprintPlanning, Color: "amber"},
		{WorkspaceID: w, CreatedByID: by, Name: "Active", Order: "o", SprintStatusType: SprintActive, Color: "blue"},
		{WorkspaceID: w, CreatedByID: by, Name: "Done", Order: "p", SprintStatusType: SprintDone, Color: "green"},
	})
	if err != nil {
		return err
	}

	err = model.CreateMany(ctx, []PriorityLevel{
		{WorkspaceID: w, CreatedByID: by, Name: "Immediate", Order: "m", Icon: "circle-alert", Color: "red"},
		{WorkspaceID: w, CreatedByID: by, Name: "High", Order: "n", Icon: "chevrons-up", Color: "orange"},
		{WorkspaceID: w, CreatedByID: by, Name: "Medium", Order: "o", Icon: "chevron-up", Color: "amber"},
		{WorkspaceID: w, CreatedByID: by, Name: "Low", Order: "p", Icon: "chevron-down", Color: "blue"},
	})
	if err != nil {
		return err
	}

	return model.CreateMany(ctx, []Tag{
		{WorkspaceID: w, CreatedByID: by, Name: "Feature", Color: "blue"},
		{WorkspaceID: w, CreatedByID: by, Name: "Request", Color: "green"},
		{WorkspaceID: w, CreatedByID: by, Name: "Bug", Color: "red"},
	})
}
