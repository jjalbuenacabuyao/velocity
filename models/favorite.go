package models

import (
	"context"
	"slices"
	"time"
	"uuid"

	"go.laravel.com/date"
	"go.laravel.com/db"
)

type FavoriteType string

const (
	FavoriteIssue   FavoriteType = "issue"
	FavoritePage    FavoriteType = "page"
	FavoriteProject FavoriteType = "project"
	FavoriteSprint  FavoriteType = "sprint"
	FavoriteTeam    FavoriteType = "team"
)

func (t FavoriteType) column() string { return string(t) + "_id" }

func (t FavoriteType) table() string { return string(t) + "s" }

type Favorite struct {
	Type      FavoriteType `json:"type"`
	ID        uuid.UUID    `json:"id"`
	TeamID    *uuid.UUID   `json:"teamId"`
	Title     string       `json:"title"`
	CreatedAt time.Time    `json:"-"`
}

func (w *Workspace) AddFavorite(ctx context.Context, userID uuid.UUID, kind FavoriteType, id uuid.UUID) error {
	_, err := db.Table("favorites").InsertOrIgnore(ctx, db.Values{
		"user_id":      userID,
		"workspace_id": w.ID,
		kind.column():  id,
		"created_at":   date.Now(ctx).UTC(),
	})

	return err
}

func (w *Workspace) RemoveFavorite(ctx context.Context, userID uuid.UUID, kind FavoriteType, id uuid.UUID) error {
	_, err := db.Table("favorites").
		WhereEq("user_id", userID).
		WhereEq("workspace_id", w.ID).
		WhereEq(kind.column(), id).
		Delete(ctx)

	return err
}

// FavoritesOf lists what the user starred, the latest first. Someone who can no
// longer see an item keeps the star, but the item is left out until they can.
func (w *Workspace) FavoritesOf(ctx context.Context, user *User) ([]Favorite, error) {
	visibility, err := w.VisibilityOf(ctx, user)
	if err != nil {
		return nil, err
	}

	starred := func(kind FavoriteType, teamID, title string) *db.Query {
		return db.Table("favorites").
			Join(kind.table(), kind.table()+".id", "=", "favorites."+kind.column()).
			WhereEq("favorites.user_id", user.ID).
			WhereEq("favorites.workspace_id", w.ID).
			SelectRaw("'" + string(kind) + "' as type").
			SelectRaw(kind.table() + ".id as id").
			SelectRaw(teamID + " as team_id").
			SelectRaw(title + " as title").
			SelectRaw("favorites.created_at as created_at")
	}

	issues := visibility.Scope(starred(FavoriteIssue, "issues.team_id", "issues.title"))
	projects := starred(FavoriteProject, "projects.team_id", "projects.name")
	pages := starred(FavoritePage, "pages.team_id", "pages.title")
	sprints := starred(FavoriteSprint, "sprints.team_id", "sprints.title").
		WhereRaw(SprintNotHidden, user.ID, SprintDraft)
	teams := starred(FavoriteTeam, "teams.id", "teams.name")

	if !visibility.All {
		visible := slices.Concat(visibility.Teams, visibility.ReporterTeams)
		pages = pages.WhereGroup(func(q *db.Query) *db.Query {
			return q.WhereNull("pages.team_id").OrWhereGroup(func(q *db.Query) *db.Query {
				return q.WhereIn("pages.team_id", visible)
			})
		})
		sprints = sprints.WhereIn("sprints.team_id", visible)
		teams = teams.WhereIn("teams.id", visible)
	}

	return issues.
		UnionAll(projects).
		UnionAll(pages).
		UnionAll(sprints).
		UnionAll(teams).
		OrderByDesc("created_at").
		OrderBy("id").
		Get[Favorite](ctx)
}
