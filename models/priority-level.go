package models

import "github.com/google/uuid"

type PriorityLevel struct {
	Base,
	Name  string
	Order string

	WorkspaceId uuid.UUID
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	Issues []Issue `gorm:"foreignKey:PriorityLevelID"`
}
