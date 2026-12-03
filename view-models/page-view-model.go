package viewmodels

import (
	"time"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
)

// PageSummary is a page row without its Content, so list responses stay small
// no matter how long the documents get.
type PageSummary struct {
	ID        uuid.UUID  `json:"id"`
	CreatedAt time.Time  `json:"createdAt"`
	UpdatedAt time.Time  `json:"updatedAt"`
	Title     string     `json:"title"`
	TeamID    *uuid.UUID `json:"teamId"`

	CreatedByID uuid.UUID   `json:"createdById"`
	CreatedBy   models.User `json:"createdBy"`

	UpdatedByID *uuid.UUID   `json:"updatedById"`
	UpdatedBy   *models.User `json:"updatedBy,omitempty"`
}
