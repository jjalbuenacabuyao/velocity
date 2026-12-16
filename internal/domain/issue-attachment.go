package domain

import "github.com/google/uuid"

// IssueAttachment is a file uploaded to the Supabase `issue-attachments` bucket
// and linked to an issue itself, rather than to one of its comments. The bytes
// never pass through this API — the browser uploads straight to Storage and
// posts the resulting metadata here.
type IssueAttachment struct {
	Base
	IssueID uuid.UUID `gorm:"type:uuid;index" json:"issueId"`
	Issue   Issue     `gorm:"foreignKey:IssueID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"-"`

	FileName string `json:"fileName"`
	Path     string `gorm:"uniqueIndex" json:"path"` // storage object path
	URL      string `json:"url"`                     // public URL
	MimeType string `json:"mimeType"`
	Size     int64  `json:"size"`
}
