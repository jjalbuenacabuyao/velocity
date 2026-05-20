package models

import "github.com/google/uuid"

type Tag struct {
  Base
  Name string
  Color string

  WorkspaceID uuid.UUID
  Workspace Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;"`
}