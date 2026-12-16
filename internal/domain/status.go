package domain

import "github.com/google/uuid"

type Status struct {
	Base
	Name       string     `json:"name"`
	Order      string     `json:"order"`
	StatusType StatusType `json:"statusType"`
	Color      string     `json:"color"`

	WorkspaceID uuid.UUID `gorm:"type:uuid;index" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	Issues []Issue `gorm:"foreignKey:StatusID" json:"issues,omitempty"`
}
