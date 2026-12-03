package models

import (
	"time"

	"github.com/google/uuid"
)

type WorkspaceUser struct {
	WorkspaceID uuid.UUID     `gorm:"type:uuid;primaryKey" json:"workspaceId"`
	UserID      uuid.UUID     `gorm:"type:uuid;primaryKey;index" json:"userId"`
	Role        WorkspaceRole `gorm:"type:varchar(20);not null;default:member" json:"role"`
	CreatedAt   time.Time     `json:"createdAt"`
}

// TableName pins the struct to the many2many join table (which GORM would
// otherwise pluralize to "workspace_users"), so Create/Delete on this model and
// SetupJoinTable all target the same "workspace_user" table.
func (WorkspaceUser) TableName() string {
	return "workspace_user"
}
