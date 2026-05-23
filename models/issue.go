package models

import (
	"time"

	"github.com/google/uuid"
)

type Issue struct {
	Base
	Title       string
	Description string
	StartDate   *time.Time
	DueDate     *time.Time
	Order       string

	AssigneeID *uuid.UUID `gorm:"type:uuid"`
	Assignee   *User      `gorm:"foreignKey:AssigneeID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	PriorityLevelID uuid.UUID     `gorm:"type:uuid"`
	PriorityLevel   PriorityLevel `gorm:"foreignKey:PriorityLevelID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	ProjectID uuid.UUID `gorm:"type:uuid"`
	Project   Project   `gorm:"foreignKey:ProjectID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	SprintID uuid.UUID `gorm:"type:uuid"`
	Sprint   Sprint    `gorm:"foreignKey:SprintID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	StatusID uuid.UUID `gorm:"type:uuid"`
	Status   Status    `gorm:"foreignKey:StatusID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	TeamID uuid.UUID `gorm:"type:uuid"`
	Team   Team      `gorm:"foreignKey:TeamID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	Tags []Tag `gorm:"many2many:issue_tag;"`
}
