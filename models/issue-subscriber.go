package models

import "github.com/google/uuid"

type IssueSubscriber struct {
	Base

	IssueID uuid.UUID `gorm:"type:uuid;not null;uniqueIndex:idx_issue_subscriber" json:"issueId"`
	Issue   Issue     `gorm:"foreignKey:IssueID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"-"`

	UserID uuid.UUID `gorm:"type:uuid;not null;uniqueIndex:idx_issue_subscriber" json:"userId"`
	User   User      `gorm:"foreignKey:UserID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"-"`
}
