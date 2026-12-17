package issues

import (
	"context"
	"net/http"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

// What an issue refers to has to be in its own workspace. These find it there.

func invalid(what string) error {
	return web.Errorf(http.StatusBadRequest, "Invalid %s", what)
}

func teamIn(ctx context.Context, workspace *models.Workspace, id uuid.UUID) (models.Team, error) {
	team, err := model.Related[models.Team](workspace, "teams").Find(ctx, id)
	if db.IsNotFound(err) {
		err = invalid("team")
	}

	return team, err
}

func statusIn(ctx context.Context, workspace *models.Workspace, id uuid.UUID) (models.Status, error) {
	status, err := model.Related[models.Status](workspace, "statuses").Find(ctx, id)
	if db.IsNotFound(err) {
		err = invalid("status")
	}

	return status, err
}

func priorityIn(ctx context.Context, workspace *models.Workspace, id uuid.UUID) (models.PriorityLevel, error) {
	priority, err := model.Related[models.PriorityLevel](workspace, "priority_levels").Find(ctx, id)
	if db.IsNotFound(err) {
		err = invalid("priority")
	}

	return priority, err
}

func assigneeIn(ctx context.Context, workspace *models.Workspace, id uuid.UUID) (models.WorkspaceUser, error) {
	member, err := model.Related[models.WorkspaceUser](workspace, "members").Find(ctx, id)
	if db.IsNotFound(err) {
		err = invalid("assignee")
	}

	return member, err
}

// tagsIn finds all the tags, or fails.
func tagsIn(ctx context.Context, workspace *models.Workspace, ids []uuid.UUID) ([]models.Tag, error) {
	if len(ids) == 0 {
		return nil, nil
	}

	tags, err := model.Related[models.Tag](workspace, "tags").WhereIn("id", ids).Get(ctx)
	if err != nil {
		return nil, err
	}
	found := map[uuid.UUID]bool{}
	for _, tag := range tags {
		found[tag.ID] = true
	}
	for _, id := range ids {
		if !found[id] {
			return nil, invalid("tag")
		}
	}

	return tags, nil
}

func tagIDs(tags []models.Tag) []uuid.UUID {
	ids := make([]uuid.UUID, len(tags))
	for i, tag := range tags {
		ids[i] = tag.ID
	}

	return ids
}

// projectIn and sprintIn find what an issue of the team may be put in: the
// team's own projects and sprints.

func projectIn(ctx context.Context, team *models.Team, id uuid.UUID) (models.Project, error) {
	project, err := model.Related[models.Project](team, "projects").Find(ctx, id)
	if db.IsNotFound(err) {
		err = invalid("project")
	}

	return project, err
}

// sprintIn leaves out other people's drafts, which the user can't see.
func sprintIn(ctx context.Context, team *models.Team, user *models.User, id uuid.UUID) (models.Sprint, error) {
	sprint, err := models.VisibleSprints(model.Related[models.Sprint](team, "sprints"), user.ID).Find(ctx, id)
	if db.IsNotFound(err) {
		err = invalid("sprint")
	}

	return sprint, err
}

// parseDate reads a calendar date or a full timestamp. No value is no date.
func parseDate(value *string) (*time.Time, error) {
	date, ok := models.ParseDate(value)
	if !ok {
		return nil, invalid("date")
	}

	return date, nil
}
