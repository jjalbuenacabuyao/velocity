package models

import (
	"time"

	"github.com/google/uuid"
)

type Sprint struct {
	Base
	Title       string    `json:"title"`
	Description string    `json:"description"`
	StartDate   time.Time `json:"startDate"`
	EndDate     time.Time `json:"endDate"`

	WorkspaceID uuid.UUID `gorm:"type:uuid" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"workspace,omitempty"`

	SprintStatusID uuid.UUID    `gorm:"type:uuid" json:"sprintStatusId"`
	SprintStatus   SprintStatus `gorm:"foreignKey:SprintStatusID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"sprintStatus,omitempty"`

	Issues []Issue `gorm:"foreignKey:SprintID" json:"issues,omitempty"`
}
