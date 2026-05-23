package models

import "github.com/google/uuid"

type Project struct {
	Base
	Name        string
	Description string

	WorkspaceID uuid.UUID `gorm:"type:uuid"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	Issues []Issue `gorm:"foreignKey:ProjectID"`
}
