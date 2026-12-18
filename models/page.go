package models

import (
	"time"
	"uuid"
)

type Page struct {
	ID          uuid.UUID  `json:"id"`
	WorkspaceID uuid.UUID  `json:"workspaceId"`
	TeamID      *uuid.UUID `json:"teamId"`
	CreatedByID *uuid.UUID `json:"createdById"`
	UpdatedByID *uuid.UUID `json:"updatedById"`
	Title       string     `json:"title"`
	Content     string     `json:"content"`
	CreatedAt   time.Time  `json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`
}
