package models

import (
	"time"
	"uuid"
)

// View is a saved set of filters and display settings. One with a team belongs
// to that team's issues; one without is its creator's own, over "my issues".
type View struct {
	ID          uuid.UUID  `json:"id"`
	WorkspaceID uuid.UUID  `json:"workspaceId"`
	TeamID      *uuid.UUID `json:"teamId"`
	CreatedByID uuid.UUID  `json:"createdById"`
	Name        string     `json:"name"`
	Type        string     `json:"type"`
	IsPrivate   bool       `json:"isPrivate"`
	// Payload is JSON that only the client reads.
	Payload   string    `json:"payload"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

const (
	ViewIssues  = "issues"
	ViewSprints = "sprints"
)
