package models

import (
	"time"
	"uuid"
)

// SprintStatusType is the stage a sprint status stands for. The values are
// stored, ascend in lifecycle order, and match the client's SprintStatusType.
type SprintStatusType int

const (
	SprintDraft SprintStatusType = iota
	SprintPlanning
	SprintActive
	SprintDone
)

type SprintStatus struct {
	ID               uuid.UUID        `json:"id"`
	WorkspaceID      uuid.UUID        `json:"workspaceId"`
	Name             string           `json:"name"`
	Order            string           `json:"order" db:"sort_order"`
	SprintStatusType SprintStatusType `json:"sprintStatusType"`
	Color            string           `json:"color"`
	CreatedByID      *uuid.UUID       `json:"createdById"`
	CreatedAt        time.Time        `json:"createdAt"`
	UpdatedAt        time.Time        `json:"updatedAt"`
}
