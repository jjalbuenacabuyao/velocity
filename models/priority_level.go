package models

import (
	"time"
	"uuid"
)

type PriorityLevel struct {
	ID          uuid.UUID  `json:"id"`
	WorkspaceID uuid.UUID  `json:"workspaceId"`
	Name        string     `json:"name"`
	Order       string     `json:"order" db:"sort_order"`
	Icon        string     `json:"icon"`
	Color       string     `json:"color"`
	CreatedByID *uuid.UUID `json:"createdById"`
	CreatedAt   time.Time  `json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`
}
