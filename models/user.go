package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type User struct {
	ID         uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()"`
	CreatedAt  time.Time
	UpdatedAt  time.Time
	DeletedAt  gorm.DeletedAt `gorm:"index"`
	FirstName  string
	LastName   string
	Email      string `gorm:"unique"`
	Thumbnail  *string
	Issues     []Issue     `gorm:"foreignKey:CreatedByID"`
	Projects   []Project   `gorm:"foreignKey:CreatedByID"`
	Workspaces []Workspace `gorm:"foreignKey:CreatedByID"`
}
