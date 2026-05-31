package models

import "github.com/google/uuid"

type Project struct {
	Base
	Name        string `json:"name"`
	Description string `json:"description"`

	WorkspaceID uuid.UUID `gorm:"type:uuid" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"workspace,omitempty"`

	Issues []Issue `gorm:"foreignKey:ProjectID" json:"issues,omitempty"`
}
