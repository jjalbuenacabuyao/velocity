package models

import (
	"context"
	"regexp"
	"slices"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

// The sanitizer escapes quotes in text, so only a real mention matches.
var mention = regexp.MustCompile(`<bdi[^>]* data-mention="([^"]+)"`)

// mentioned is everyone a sanitized text mentions, each once.
func mentioned(text string) []uuid.UUID {
	var ids []uuid.UUID
	for _, match := range mention.FindAllStringSubmatch(text, -1) {
		if id, err := uuid.Parse(match[1]); err == nil && !slices.Contains(ids, id) {
			ids = append(ids, id)
		}
	}

	return ids
}

// NewlyMentioned is who the text mentions that the one it replaces didn't. It
// leaves out the actor, and anyone who may not see the thread: the browser may
// send any ID.
func NewlyMentioned(ctx context.Context, thread Thread, actor *User, before, after string) ([]uuid.UUID, error) {
	already := append(mentioned(before), actor.ID)

	return thread.Viewers(ctx, slices.DeleteFunc(mentioned(after), func(id uuid.UUID) bool {
		return slices.Contains(already, id)
	}))
}

// NotifyMentioned tells the people that the actor mentioned them, and has them
// follow the thread, so that they hear what comes of it. Call it after telling
// the followers of the same change.
func NotifyMentioned(ctx context.Context, thread Thread, actor *User, ids []uuid.UUID) error {
	for _, id := range ids {
		if err := thread.Subscribe(ctx, id); err != nil {
			return err
		}
	}

	return thread.Notify(ctx, actor, NotificationMention, "mentioned you", ids...)
}

// PublishMentions tells those whom a sprint mentioned while it was a draft,
// which only its creator could see. Call it once the sprint isn't one anymore.
// A sprint may go back to being a draft, so it leaves out those already told.
func (s *Sprint) PublishMentions(ctx context.Context, actor *User) error {
	text := s.Description
	comments, err := model.Query[Comment]().WhereEq("sprint_id", s.ID).Pluck[string](ctx, "content")
	if err != nil {
		return err
	}
	for _, comment := range comments {
		text += comment
	}

	ids, err := NewlyMentioned(ctx, s, actor, "", text)
	if err != nil || len(ids) == 0 {
		return err
	}
	told, err := db.Table("notifications").
		WhereEq("sprint_id", s.ID).
		WhereEq("type", NotificationMention).
		WhereIn("recipient_id", ids).
		Pluck[uuid.UUID](ctx, "recipient_id")
	if err != nil {
		return err
	}

	return NotifyMentioned(ctx, s, actor, slices.DeleteFunc(ids, func(id uuid.UUID) bool {
		return slices.Contains(told, id)
	}))
}
