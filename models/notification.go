package models

import (
	"time"

	"github.com/google/uuid"
)

type NotificationType string

const (
	NotificationTypeComment  NotificationType = "comment"
	NotificationTypeActivity NotificationType = "activity"
)

type Notification struct {
	Base

	RecipientID uuid.UUID `gorm:"type:uuid;not null;index" json:"recipientId"`
	Recipient   User      `gorm:"foreignKey:RecipientID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"-"`

	IssueID uuid.UUID `gorm:"type:uuid;not null;index" json:"issueId"`
	Issue   Issue     `gorm:"foreignKey:IssueID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"issue,omitempty"`

	ActorID *uuid.UUID `gorm:"type:uuid" json:"actorId"`
	Actor   *User      `gorm:"foreignKey:ActorID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"actor,omitempty"`

	Type    NotificationType `gorm:"not null" json:"type"`
	Message string           `gorm:"not null" json:"message"`

	Read   bool       `gorm:"not null;default:false" json:"read"`
	ReadAt *time.Time `json:"readAt"`
}
