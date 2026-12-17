package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/model"
)

type Comment struct {
	ID              uuid.UUID  `json:"id"`
	IssueID         uuid.UUID  `json:"issueId"`
	ParentCommentID *uuid.UUID `json:"parentCommentId"`
	CreatedByID     *uuid.UUID `json:"createdById"`
	Content         string     `json:"content"`
	CreatedAt       time.Time  `json:"createdAt"`
	UpdatedAt       time.Time  `json:"updatedAt"`
}

// Author is who wrote a comment or made a change.
type Author struct {
	ID        uuid.UUID `json:"id"`
	FirstName string    `json:"firstName"`
	LastName  string    `json:"lastName"`
	Thumbnail *string   `json:"thumbnail"`
}

// Authors returns the users with these IDs, ready to be looked up by the
// CreatedByID of a record.
func Authors(ctx context.Context, ids []*uuid.UUID) (func(*uuid.UUID) Author, error) {
	keys := []uuid.UUID{}
	for _, id := range ids {
		if id != nil {
			keys = append(keys, *id)
		}
	}

	authors := map[uuid.UUID]Author{}
	if len(keys) > 0 {
		users, err := model.Query[User]().WhereIn("id", keys).Get(ctx)
		if err != nil {
			return nil, err
		}
		for _, user := range users {
			authors[user.ID] = Author{
				ID: user.ID, FirstName: user.FirstName, LastName: user.LastName, Thumbnail: user.Thumbnail,
			}
		}
	}

	return func(id *uuid.UUID) Author {
		if id != nil {
			if author, ok := authors[*id]; ok {
				return author
			}
		}

		return Author{FirstName: "Deleted", LastName: "user"}
	}, nil
}
