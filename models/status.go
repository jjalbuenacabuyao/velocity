package models

import "github.com/google/uuid"

type Status struct {
	Base
	Name  string
	Order string

	WorkspaceID uuid.UUID `gorm:"type:uuid"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	StatusTypeID uuid.UUID  `gorm:"type:uuid"`
	StatusType   StatusType `gorm:"foreignKey:StatusTypeID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	Issues []Issue `gorm:"foreignKey:StatusID"`
}
