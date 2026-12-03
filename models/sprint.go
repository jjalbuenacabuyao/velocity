package models

import (
	"time"

	"github.com/google/uuid"
)

type Sprint struct {
	Base
	Title       string     `json:"title"`
	Description string     `json:"description"`
	StartDate   *time.Time `json:"startDate"`
	EndDate     *time.Time `json:"endDate"`
	Capacity    *int       `json:"capacity"`

	WorkspaceID uuid.UUID `gorm:"type:uuid;index" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	TeamID uuid.UUID `gorm:"type:uuid;index" json:"teamId"`
	Team   Team      `gorm:"foreignKey:TeamID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	SprintStatusID *uuid.UUID    `gorm:"type:uuid" json:"sprintStatusId"`
	SprintStatus   *SprintStatus `gorm:"foreignKey:SprintStatusID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	Issues []Issue `gorm:"foreignKey:SprintID" json:"-"`
}
