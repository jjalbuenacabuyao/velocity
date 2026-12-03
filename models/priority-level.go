package models

import "github.com/google/uuid"

type PriorityLevel struct {
	Base
	Name  string `json:"name"`
	Order string `json:"order"`
	Icon  string `json:"icon"`
	Color string `json:"color"`

	WorkspaceID uuid.UUID `gorm:"type:uuid;index" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	Issues []Issue `gorm:"foreignKey:PriorityLevelID" json:"issues,omitempty"`
}
