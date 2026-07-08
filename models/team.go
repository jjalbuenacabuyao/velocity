package models

import "github.com/google/uuid"

type Team struct {
	Base
	Name        string `json:"name"`
	TeamCode    string `json:"teamCode"`
	Description string `json:"description"`

	WorkspaceID uuid.UUID `gorm:"type:uuid" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	LeaderID *uuid.UUID `gorm:"type:uuid" json:"leaderId"`
	Leader   *User      `gorm:"foreignKey:LeaderID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"leader,omitempty"`

	Projects []Project `gorm:"many2many:project_team;" json:"projects,omitempty"`

	Members []User `gorm:"many2many:team_user;" json:"members,omitempty"`
}
