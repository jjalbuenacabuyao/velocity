package models

import (
	"time"

	"github.com/google/uuid"
)

type Project struct {
	Base
	Name        string     `json:"name"`
	Description string     `json:"description"`
	TargetDate  *time.Time `json:"targetDate"`

	PriorityLevelID *uuid.UUID     `gorm:"type:uuid" json:"priorityLevelId"`
	PriorityLevel   *PriorityLevel `gorm:"foreignKey:PriorityLevelID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	WorkspaceID uuid.UUID `gorm:"type:uuid" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	Teams []Team `gorm:"many2many:project_team;" json:"teams,omitempty"`

	Issues []Issue `gorm:"foreignKey:ProjectID" json:"issues,omitempty"`
}
