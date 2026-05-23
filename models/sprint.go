package models

import (
	"time"

	"github.com/google/uuid"
)

type Sprint struct {
	Base
	Title       string
	Description string
	StartDate   time.Time
	EndDate     time.Time

	WorkspaceID uuid.UUID `gorm:"type:uuid"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	SprintStatusID uuid.UUID    `gorm:"type:uuid"`
	SprintStatus   SprintStatus `gorm:"foreignKey:SprintStatusID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`

	Issues []Issue `gorm:"foreignKey:SprintID"`
}
