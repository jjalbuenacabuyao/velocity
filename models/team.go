package models

import "github.com/google/uuid"

type Team struct {
	Base
	Name     string
	TeamCode string

	WorkspaceID uuid.UUID `gorm:"type:uuid"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	Members []User `gorm:"many2many:team_user;"`
}
