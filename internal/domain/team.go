package domain

import "github.com/google/uuid"

type Team struct {
	Base
	Name        string `json:"name"`
	TeamCode    string `json:"teamCode"`
	Description string `json:"description"`

	WorkspaceID uuid.UUID `gorm:"type:uuid;index" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	Projects []Project `gorm:"foreignKey:TeamID" json:"projects,omitempty"`

	Members []User `gorm:"many2many:team_user;" json:"members,omitempty"`
}
