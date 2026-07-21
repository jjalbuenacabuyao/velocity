package models

type Workspace struct {
	Base
	Name        string `json:"name"`
	Description string `json:"description"`

	Members        []User          `gorm:"many2many:workspace_user;" json:"members,omitempty"`
	Projects       []Project       `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"projects,omitempty"`
	PriorityLevels []PriorityLevel `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"priorityLevels,omitempty"`
	Sprints        []Sprint        `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"sprints,omitempty"`
	Statuses       []Status        `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"statuses,omitempty"`
	SprintStatuses []SprintStatus  `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"sprintStatuses,omitempty"`
	Tags           []Tag           `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"tags,omitempty"`
}
