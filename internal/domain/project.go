package domain

import (
	"time"

	"github.com/google/uuid"
)

type Project struct {
	Base
	Name        string     `json:"name"`
	Description string     `json:"description"`
	StartDate   *time.Time `json:"startDate"`
	DueDate     *time.Time `json:"dueDate"`

	PriorityLevelID *uuid.UUID     `gorm:"type:uuid" json:"priorityLevelId"`
	PriorityLevel   *PriorityLevel `gorm:"foreignKey:PriorityLevelID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	WorkspaceID uuid.UUID `gorm:"type:uuid;index" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	// A project belongs to exactly one team; a team has many projects.
	TeamID uuid.UUID `gorm:"type:uuid;index" json:"teamId"`
	Team   *Team     `gorm:"foreignKey:TeamID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"team,omitempty"`

	Issues []Issue `gorm:"foreignKey:ProjectID" json:"issues,omitempty"`
}
