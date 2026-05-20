package models

import "github.com/google/uuid"

type Status struct {
	Base
	Name        string
	Order       string

	WorkspaceID uuid.UUID
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	StatusTypeID uuid.UUID
	StatusType   StatusType `gorm:"foreignKey:StatusTypeID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	Issues []Issue `gorm:"foreignKey:StatusID"`
}
