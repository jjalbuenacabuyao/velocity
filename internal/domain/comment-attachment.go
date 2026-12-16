package domain

import "github.com/google/uuid"

// CommentAttachment is a file uploaded to the Supabase `comment-attachment`
// bucket and linked to a comment. The bytes never pass through this API — the
// browser uploads straight to Storage and posts the resulting metadata here.
type CommentAttachment struct {
	Base
	CommentID uuid.UUID `gorm:"type:uuid;index" json:"commentId"`
	Comment   Comment   `gorm:"foreignKey:CommentID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"-"`

	FileName string `json:"fileName"`
	Path     string `gorm:"uniqueIndex" json:"path"` // storage object path
	URL      string `json:"url"`                     // public URL
	MimeType string `json:"mimeType"`
	Size     int64  `json:"size"`
}
