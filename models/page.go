package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

// PageEditors is who may change a page, out of those who may read it.
type PageEditors string

const (
	PageEditorsEveryone PageEditors = "everyone"
	PageEditorsCreator  PageEditors = "creator"
)

type Page struct {
	ID          uuid.UUID   `json:"id"`
	WorkspaceID uuid.UUID   `json:"workspaceId"`
	TeamID      *uuid.UUID  `json:"teamId"`
	CreatedByID *uuid.UUID  `json:"createdById"`
	UpdatedByID *uuid.UUID  `json:"updatedById"`
	Title       string      `json:"title"`
	Content     string      `json:"content"`
	EditableBy  PageEditors `json:"editableBy"`
	CreatedAt   time.Time   `json:"createdAt"`
	UpdatedAt   time.Time   `json:"updatedAt"`

	Versions []PageVersion `json:"-" model:"has_many"`
}

// PageVersion is what a page said once someone had finished working on it. The
// latest one is always what the page says now.
type PageVersion struct {
	ID           uuid.UUID  `json:"id"`
	PageID       uuid.UUID  `json:"pageId"`
	CreatedByID  *uuid.UUID `json:"createdById"`
	Title        string     `json:"title"`
	Content      string     `json:"content"`
	RestoredFrom *time.Time `json:"restoredFrom"`
	CreatedAt    time.Time  `json:"createdAt"`
	UpdatedAt    time.Time  `json:"updatedAt"`
}

const (
	// A page saves every few seconds while someone types. Their saves go into
	// one version for this long, and then start another.
	pageVersionSpan = 10 * time.Minute

	// Losing more than this, and more than half of the page, is likely to be
	// what someone wants to undo. It starts a version, however recent the last.
	pageVersionLoss = 200
)

func (p *Page) IsEditableBy(userID uuid.UUID) bool {
	return p.EditableBy == PageEditorsEveryone || p.IsCreator(userID)
}

func (p *Page) IsCreator(userID uuid.UUID) bool {
	return p.CreatedByID != nil && *p.CreatedByID == userID
}

// Create adds the page, whose history starts with what it says now.
func (p *Page) Create(ctx context.Context) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		if err := model.Create(ctx, p); err != nil {
			return err
		}

		return p.keepVersion(ctx, *p.CreatedByID, nil)
	})
}

// Edit saves the title, the content or both as the user's, and keeps what the
// page then says in its history.
func (p *Page) Edit(ctx context.Context, userID uuid.UUID, values db.Values) error {
	return p.save(ctx, userID, values, nil)
}

// Restore makes the page say what it did in that version. That's a version of
// its own, so the ones after it are kept.
func (p *Page) Restore(ctx context.Context, userID uuid.UUID, version *PageVersion) error {
	values := db.Values{"title": version.Title, "content": version.Content}

	return p.save(ctx, userID, values, &version.UpdatedAt)
}

func (p *Page) save(ctx context.Context, userID uuid.UUID, values db.Values, restoredFrom *time.Time) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		// Two saves at once would each start a version.
		if _, err := model.Query[Page]().WhereEq("id", p.ID).LockForUpdate().First(ctx); err != nil {
			return err
		}

		values["updated_by_id"] = userID
		if err := model.Update(ctx, p, values); err != nil {
			return err
		}

		return p.keepVersion(ctx, userID, restoredFrom)
	})
}

func (p *Page) keepVersion(ctx context.Context, userID uuid.UUID, restoredFrom *time.Time) error {
	latest, err := model.Related[PageVersion](p, "versions").
		OrderByDesc("created_at").
		OrderByDesc("id").
		First(ctx)
	if err != nil && !db.IsNotFound(err) {
		return err
	}
	if err == nil {
		if latest.Title == p.Title && latest.Content == p.Content {
			return nil
		}
		if restoredFrom == nil && latest.takes(p, userID) {
			return model.Update(ctx, &latest, db.Values{"title": p.Title, "content": p.Content})
		}
	}

	return model.Create(ctx, &PageVersion{
		PageID:       p.ID,
		CreatedByID:  &userID,
		Title:        p.Title,
		Content:      p.Content,
		RestoredFrom: restoredFrom,
	})
}

// takes tells whether the version can go on to say what the page now does,
// without losing anything worth going back to.
func (v *PageVersion) takes(page *Page, userID uuid.UUID) bool {
	lost := len(v.Content) - len(page.Content)

	return v.CreatedByID != nil && *v.CreatedByID == userID &&
		v.RestoredFrom == nil &&
		time.Since(v.CreatedAt) < pageVersionSpan &&
		(lost < pageVersionLoss || lost < len(v.Content)/2)
}
