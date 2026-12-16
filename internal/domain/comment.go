package domain

import "github.com/google/uuid"

type Comment struct {
	Base
	Content string `json:"content"`

	IssueID uuid.UUID `gorm:"type:uuid;index" json:"issueId"`
	Issue   Issue     `gorm:"foreignKey:IssueID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"-"`

	ParentCommentID *uuid.UUID `gorm:"type:uuid;index" json:"parentCommentId"`
	ParentComment   *Comment   `gorm:"foreignKey:ParentCommentID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"-"`
	Replies         []Comment  `gorm:"foreignKey:ParentCommentID" json:"replies"`

	Attachments []CommentAttachment `gorm:"foreignKey:CommentID" json:"attachments"`

	CreatedBy User `gorm:"foreignKey:CreatedByID" json:"createdBy"`
}
