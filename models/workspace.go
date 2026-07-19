package models

type Workspace struct {
	Base
	Name        string `json:"name"`
	Description string `json:"description"`

	Members        []User          `gorm:"many2many:workspace_user;" json:"members,omitempty"`
	Projects       []Project       `gorm:"foreignKey:WorkspaceID" json:"projects,omitempty"`
	PriorityLevels []PriorityLevel `gorm:"foreignKey:WorkspaceID" json:"priorityLevels,omitempty"`
	Sprints        []Sprint        `gorm:"foreignKey:WorkspaceID" json:"sprints,omitempty"`
	Statuses       []Status        `gorm:"foreignKey:WorkspaceID" json:"statuses,omitempty"`
	SprintStatuses []SprintStatus  `gorm:"foreignKey:WorkspaceID" json:"sprintStatuses,omitempty"`
	Tags           []Tag           `gorm:"foreignKey:WorkspaceID" json:"tags,omitempty"`
}
