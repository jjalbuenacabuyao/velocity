package models

import "github.com/google/uuid"

type View struct {
	Base
	Name      string `json:"name"`
	Type      string `json:"type"`
	IsPrivate bool   `json:"isPrivate"`
	Payload   string `gorm:"type:text" json:"payload"`

	TeamID *uuid.UUID `gorm:"type:uuid;index" json:"teamId"`
	Team   Team       `gorm:"foreignKey:TeamID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	WorkspaceID uuid.UUID `gorm:"type:uuid;index" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`
}
