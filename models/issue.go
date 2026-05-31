package models

import (
	"time"

	"github.com/google/uuid"
)

type Issue struct {
	Base
	Title       string     `json:"title"`
	Description string     `json:"description"`
	StartDate   *time.Time `json:"startDate"`
	DueDate     *time.Time `json:"dueDate"`
	Order       string     `json:"order"`

	AssigneeID *uuid.UUID `gorm:"type:uuid" json:"assigneeId"`
	Assignee   *User      `gorm:"foreignKey:AssigneeID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"assignee,omitempty"`

	PriorityLevelID uuid.UUID     `gorm:"type:uuid" json:"priorityLevelId"`
	PriorityLevel   PriorityLevel `gorm:"foreignKey:PriorityLevelID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"priorityLevel,omitempty"`

	ProjectID uuid.UUID `gorm:"type:uuid" json:"projectId"`
	Project   Project   `gorm:"foreignKey:ProjectID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"project,omitempty"`

	SprintID uuid.UUID `gorm:"type:uuid" json:"sprintId"`
	Sprint   Sprint    `gorm:"foreignKey:SprintID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"sprint,omitempty"`

	StatusID uuid.UUID `gorm:"type:uuid" json:"statusId"`
	Status   Status    `gorm:"foreignKey:StatusID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"status,omitempty"`

	TeamID uuid.UUID `gorm:"type:uuid" json:"teamId"`
	Team   Team      `gorm:"foreignKey:TeamID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"team,omitempty"`

	Tags []Tag `gorm:"many2many:issue_tag;" json:"tags,omitempty"`
}
