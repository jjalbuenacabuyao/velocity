package models

type SprintStatus struct {
	Base
	Name string

	Sprints []Sprint `gorm:"foreignKey:SprintStatusID"`
}
