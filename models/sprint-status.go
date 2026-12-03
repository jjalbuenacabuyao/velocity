package models

import "github.com/google/uuid"

type SprintStatus struct {
	Base
	Name             string           `json:"name"`
	Order            string           `json:"order"`
	SprintStatusType SprintStatusType `json:"sprintStatusType"`
	Color            string           `json:"color"`

	WorkspaceID uuid.UUID `gorm:"type:uuid;index" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	Sprints []Sprint `gorm:"foreignKey:SprintStatusID" json:"sprints,omitempty"`
}
