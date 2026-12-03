package models

import "github.com/google/uuid"

type Tag struct {
	Base
	Name  string `json:"name"`
	Color string `json:"color"`

	WorkspaceID uuid.UUID `gorm:"type:uuid;index" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`
}
