package models

import "github.com/google/uuid"

// IssueKeyCounter holds the last sequence number handed out for issue keys
// with a given team code in a workspace. It is keyed by team code rather than
// team because codes are not unique within a workspace, and issue keys
// ("<teamCode>-<n>") are unique per workspace — two teams sharing a code must
// draw from one sequence.
type IssueKeyCounter struct {
	WorkspaceID uuid.UUID `gorm:"type:uuid;primaryKey" json:"workspaceId"`
	TeamCode    string    `gorm:"primaryKey" json:"teamCode"`
	LastValue   int       `gorm:"not null" json:"lastValue"`
}
