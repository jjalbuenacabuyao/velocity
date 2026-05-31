package models

type SprintStatus struct {
	Base
	Name string `json:"name"`

	Sprints []Sprint `gorm:"foreignKey:SprintStatusID" json:"sprints,omitempty"`
}
