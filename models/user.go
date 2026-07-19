package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type User struct {
	ID             uuid.UUID      `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	CreatedAt      time.Time      `json:"createdAt"`
	UpdatedAt      time.Time      `json:"updatedAt"`
	DeletedAt      gorm.DeletedAt `gorm:"index" json:"deletedAt"`
	FirstName      string         `json:"firstName"`
	LastName       string         `json:"lastName"`
	Email          string         `gorm:"unique" json:"email"`
	SupabaseUserID *string        `gorm:"uniqueIndex" json:"-"`
	Thumbnail      *string        `json:"thumbnail"`
	Issues         []Issue        `gorm:"foreignKey:CreatedByID" json:"issues,omitempty"`
	Projects       []Project      `gorm:"foreignKey:CreatedByID" json:"projects,omitempty"`
	Workspaces     []Workspace    `gorm:"foreignKey:CreatedByID" json:"workspaces,omitempty"`
}
