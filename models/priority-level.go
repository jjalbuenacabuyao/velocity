package models

import "github.com/google/uuid"

type PriorityLevel struct {
	Base
	Name  string
	Order string

	WorkspaceID uuid.UUID `gorm:"type:uuid"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	Issues []Issue `gorm:"foreignKey:PriorityLevelID"`
}
