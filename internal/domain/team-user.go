package domain

import (
	"time"

	"github.com/google/uuid"
)

type TeamUser struct {
	TeamID    uuid.UUID `gorm:"type:uuid;primaryKey" json:"teamId"`
	UserID    uuid.UUID `gorm:"type:uuid;primaryKey;index" json:"userId"`
	Role      TeamRole  `gorm:"type:varchar(20);not null;default:member" json:"role"`
	CreatedAt time.Time `json:"createdAt"`
}

func (TeamUser) TableName() string {
	return "team_user"
}
