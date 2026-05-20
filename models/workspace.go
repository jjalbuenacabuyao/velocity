package models

import "github.com/google/uuid"

type Workspace struct {
	Base
	CreatedById uuid.UUID
	Name        string
	Description string

	Members        []User          `gorm:"many2many:workspace_user;"`
	Projects       []Project       `gorm:"foreignKey:WorkspaceID"`
	PriorityLevels []PriorityLevel `gorm:"foreignKey:WorkspaceID"`
	Sprints        []Sprint        `gorm:"foreignKey:WorkspaceID"`
	Statuses       []Status        `gorm:"foreignKey:WorkspaceID"`
	Tags           []Tag           `gorm:"foreignKey:WorkspaceID"`
}
