// Package thumbnails handles users' profile pictures.
package thumbnails

import (
	"fmt"
	"net/http"
	"path"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/storage"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type StoreThumbnail struct {
	Thumbnail *web.Upload `json:"thumbnail"`
}

func (f *StoreThumbnail) Rules() validation.Rules {
	return validation.For(f,
		// The client sends a small square JPEG. The limit is in kilobytes.
		rule.Field(&f.Thumbnail, rule.Required, rule.Mimes("jpg"), rule.Max(1024)),
	)
}

// Store sets the caller's profile picture.
func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreThumbnail]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	directory, name := path.Split(user.ThumbnailFile())
	if _, err := form.Thumbnail.StoreAs(r, storage.From(r), directory, name); err != nil {
		return web.Fail(err)
	}

	// The version makes browsers fetch a changed picture again.
	url := fmt.Sprintf("/api/users/%s/thumbnail?v=%d", user.ID, date.Now(r).UnixMilli())
	if err := model.Update(r, user, db.Values{"thumbnail": url}); err != nil {
		return web.Fail(err)
	}

	return web.JSON(user)
}

// Destroy removes the caller's profile picture.
func Destroy(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"thumbnail": nil}); err != nil {
		return web.Fail(err)
	}
	if err := storage.From(r).Delete(r, user.ThumbnailFile()); err != nil {
		return web.Fail(err)
	}

	return web.JSON(user)
}

// Show sends a user's profile picture. Anyone signed in may see it, as it is
// shown wherever its owner's name is.
func Show(r *web.Request) *web.Response {
	user, err := model.Query[models.User]().FromRoute(r, "user")
	if err != nil {
		return web.Fail(err)
	}
	if user.Thumbnail == nil {
		return web.Abort(http.StatusNotFound)
	}

	// The address changes with the picture, so a copy never goes stale.
	return web.DiskFile(storage.From(r), user.ThumbnailFile()).
		WithHeader("Content-Type", "image/jpeg").
		WithHeader("Cache-Control", "private, max-age=31536000, immutable")
}
