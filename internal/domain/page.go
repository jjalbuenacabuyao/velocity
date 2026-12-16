package domain

import "github.com/google/uuid"

type Page struct {
	Base
	Title   string `gorm:"not null" json:"title"`
	Content string `gorm:"type:text" json:"content"`

	WorkspaceID uuid.UUID `gorm:"type:uuid;index" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"-"`

	TeamID *uuid.UUID `gorm:"type:uuid;index" json:"teamId"`
	Team   *Team      `gorm:"foreignKey:TeamID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"team,omitempty"`

	CreatedBy User `gorm:"foreignKey:CreatedByID" json:"createdBy"`

	UpdatedByID *uuid.UUID `gorm:"type:uuid" json:"updatedById"`
	UpdatedBy   *User      `gorm:"foreignKey:UpdatedByID" json:"updatedBy,omitempty"`
}
