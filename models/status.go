package models

import "github.com/google/uuid"

type Status struct {
	Base
	Name  string `json:"name"`
	Order string `json:"order"`

	WorkspaceID uuid.UUID `gorm:"type:uuid" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"workspace,omitempty"`

	StatusTypeID uuid.UUID  `gorm:"type:uuid" json:"statusTypeId"`
	StatusType   StatusType `gorm:"foreignKey:StatusTypeID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"statusType,omitempty"`

	Issues []Issue `gorm:"foreignKey:StatusID" json:"issues,omitempty"`
}
