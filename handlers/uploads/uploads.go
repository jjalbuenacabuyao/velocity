// Package uploads receives files in parts over the tus 1.0 resumable upload
// protocol (https://tus.io), so that a dropped connection costs only the part
// that was on its way. A finished upload is then put on an issue by
// handlers/attachments, or on a comment by handlers/comments.
package uploads

import (
	"bufio"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"net/http"
	"path"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/storage"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

const (
	version   = "1.0.0"
	chunkType = "application/offset+octet-stream"
)

// Store starts an upload, from the file's size and name.
func Store(r *web.Request) *web.Response {
	workspace, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return web.Fail(err)
	}

	size, err := strconv.ParseInt(r.Header.Get("Upload-Length"), 10, 64)
	if err != nil || size <= 0 {
		return web.Abortf(http.StatusBadRequest, "An upload needs the size of its file")
	}
	if size > models.MaxAttachmentBytes {
		return web.Abortf(http.StatusRequestEntityTooLarge, "Files can be up to %d MB", models.MaxAttachmentBytes>>20)
	}

	name, ok := fileName(r.Header.Get("Upload-Metadata"))
	if !ok {
		return web.Abortf(http.StatusBadRequest, "An upload needs a file name of up to 255 characters")
	}

	user := r.User[models.User]()
	upload := models.Attachment{
		IssueID:     issue.ID,
		CreatedByID: &user.ID,
		FileName:    name,
		MimeType:    "application/octet-stream",
		Size:        size,
	}
	if err := model.Create(r, &upload); err != nil {
		return web.Fail(err)
	}

	location := fmt.Sprintf("/api/workspaces/%s/issues/%s/uploads/%s", workspace.ID, issue.ID, upload.ID)

	return web.NoContent().
		WithStatus(http.StatusCreated).
		WithHeader("Location", location).
		WithHeader("Tus-Resumable", version)
}

// Show tells how much of the file has arrived, which is where to resume from.
func Show(r *web.Request) *web.Response {
	upload, err := find(r)
	if err != nil {
		return web.Fail(err)
	}

	return progress(upload.Received).
		WithHeader("Upload-Length", strconv.FormatInt(upload.Size, 10)).
		WithHeader("Cache-Control", "no-store")
}

// Update takes the next part of the file.
func Update(r *web.Request) *web.Response {
	upload, err := find(r)
	if err != nil {
		return web.Fail(err)
	}

	if r.Header.Get("Content-Type") != chunkType {
		return web.Abortf(http.StatusUnsupportedMediaType, "A part must be sent as %s", chunkType)
	}
	offset, err := strconv.ParseInt(r.Header.Get("Upload-Offset"), 10, 64)
	if err != nil {
		return web.Abortf(http.StatusBadRequest, "A part needs its offset")
	}

	// When the connection drops part way, keep what arrived: the client asks
	// for the offset and carries on from there.
	chunk, readErr := io.ReadAll(r.Body)
	if tooLarge, ok := errors.AsType[*web.Error](readErr); ok && tooLarge.Status == http.StatusRequestEntityTooLarge {
		return web.Fail(readErr)
	}
	ctx := context.WithoutCancel(r)

	received := offset + int64(len(chunk))
	err = db.Transaction(ctx, func(ctx context.Context) error {
		// The lock keeps a retry from writing over the request it replaces.
		current, err := model.Query[models.Attachment]().
			WhereEq("id", upload.ID).
			WhereNull("attached_at").
			LockForUpdate().
			First(ctx)
		if err != nil {
			return err
		}
		if current.Received != offset {
			return web.Errorf(http.StatusConflict, "The upload is not at that offset")
		}
		if received > current.Size {
			return web.Errorf(http.StatusRequestEntityTooLarge, "That is more than the file's size")
		}
		if len(chunk) == 0 {
			return nil
		}
		if err := storage.From(ctx).Put(ctx, current.Chunk(offset), chunk); err != nil {
			return err
		}

		values := db.Values{"received": received}
		if received == current.Size {
			mimeType, err := assemble(ctx, &current)
			if err != nil {
				return err
			}
			values["mime_type"] = mimeType
		}

		return model.Update(ctx, &current, values)
	})
	if db.IsNotFound(err) {
		return web.Abort(http.StatusNotFound)
	}
	if err != nil {
		return web.Fail(err)
	}

	if received == upload.Size {
		removeChunks(ctx, &upload)
	}

	return progress(received)
}

// Destroy gives up on an upload.
func Destroy(r *web.Request) *web.Response {
	upload, err := find(r)
	if err != nil {
		return web.Fail(err)
	}

	// Only if it hasn't been put on an issue or a comment since.
	deleted, err := model.Query[models.Attachment]().
		WhereEq("id", upload.ID).
		WhereNull("attached_at").
		Delete(r)
	if err != nil {
		return web.Fail(err)
	}
	if deleted > 0 {
		models.DeleteAttachmentFiles(r, []models.Attachment{upload})
	}

	return web.NoContent().WithHeader("Tus-Resumable", version)
}

// find returns the upload in the route. Only its uploader can reach it, and
// only while they can still see the issue.
func find(r *web.Request) (models.Attachment, error) {
	_, issue, err := access.Issue(r, policies.ViewIssue)
	if err != nil {
		return models.Attachment{}, err
	}

	return model.Query[models.Attachment]().
		WhereEq("issue_id", issue.ID).
		WhereEq("created_by_id", r.User[models.User]().ID).
		WhereNull("attached_at").
		FromRoute(r, "upload")
}

func progress(offset int64) *web.Response {
	return web.NoContent().
		WithHeader("Upload-Offset", strconv.FormatInt(offset, 10)).
		WithHeader("Tus-Resumable", version)
}

// assemble joins the parts into the finished file and returns its type, read
// from the file's first bytes.
func assemble(ctx context.Context, upload *models.Attachment) (string, error) {
	disk := storage.From(ctx)

	var parts []io.Reader
	for offset := int64(0); offset < upload.Size; {
		part, err := disk.ReadStream(ctx, upload.Chunk(offset))
		if err != nil {
			return "", err
		}
		defer part.Close()
		parts = append(parts, part)
		offset += part.Size
	}

	file := bufio.NewReader(io.MultiReader(parts...))
	// A short file peeks short, which is all there is to read.
	head, _ := file.Peek(512)
	mimeType := http.DetectContentType(head)

	return mimeType, disk.WriteStream(ctx, upload.File(), file)
}

// removeChunks clears away the parts of a finished upload. A part left behind
// goes with the attachment, so a failure here is not the uploader's concern.
func removeChunks(ctx context.Context, upload *models.Attachment) {
	disk := storage.From(ctx)
	for file, err := range disk.Files(ctx, upload.Directory()) {
		if err != nil {
			return
		}
		if strings.HasPrefix(path.Base(file), "chunk-") {
			_ = disk.Delete(ctx, file)
		}
	}
}

// fileName reads the name from tus's Upload-Metadata header, which holds
// comma separated pairs of a key and its base64 value.
func fileName(metadata string) (string, bool) {
	for pair := range strings.SplitSeq(metadata, ",") {
		key, value, _ := strings.Cut(strings.TrimSpace(pair), " ")
		if key != "filename" {
			continue
		}
		decoded, err := base64.StdEncoding.DecodeString(value)
		if err != nil || !utf8.Valid(decoded) {
			return "", false
		}

		name := strings.TrimSpace(strings.Map(func(char rune) rune {
			switch {
			case unicode.IsControl(char):
				return -1
			case char == '/' || char == '\\':
				return '_'
			}

			return char
		}, string(decoded)))

		return name, name != "" && utf8.RuneCountInString(name) <= 255
	}

	return "", false
}
