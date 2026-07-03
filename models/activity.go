package models

import "github.com/google/uuid"

type Activity struct {
	Base
	Message       string        `json:"message"`
	ActivityField ActivityField `json:"activityField"`

	IssueID uuid.UUID `gorm:"type:uuid;index" json:"issueId"`
	Issue   Issue     `gorm:"foreignKey:IssueID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"-"`

	CreatedBy User `gorm:"foreignKey:CreatedByID" json:"createdBy"`
}
