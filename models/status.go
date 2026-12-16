package models

import (
	"time"
	"uuid"
)

// StatusType is the stage an issue status stands for. The values are stored and
// match the client's StatusType.
type StatusType int

const (
	StatusBacklog StatusType = iota
	StatusInProgress
	StatusDone
	StatusCancelled
	StatusDuplicate
)

type Status struct {
	ID          uuid.UUID  `json:"id"`
	WorkspaceID uuid.UUID  `json:"workspaceId"`
	Name        string     `json:"name"`
	Order       string     `json:"order" db:"sort_order"`
	StatusType  StatusType `json:"statusType"`
	Color       string     `json:"color"`
	CreatedByID *uuid.UUID `json:"createdById"`
	CreatedAt   time.Time  `json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`
}
