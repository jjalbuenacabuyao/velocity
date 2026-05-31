package models

import "github.com/google/uuid"

type Team struct {
	Base
	Name     string `json:"name"`
	TeamCode string `json:"teamCode"`

	WorkspaceID uuid.UUID `gorm:"type:uuid" json:"workspaceId,omitempty"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"workspace,omitempty"`

	Members []User `gorm:"many2many:team_user;" json:"members,omitempty"`
}
