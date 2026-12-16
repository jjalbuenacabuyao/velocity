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

// refuseUnported rejects a project or sprint: there are none on this server yet.
func refuseUnported(projectID, sprintID *uuid.UUID) error {
	if projectID != nil {
		return invalid("project")
	}
	if sprintID != nil {
		return invalid("sprint")
	}

	return nil
}

// parseDate reads a calendar date or a full timestamp. No value is no date.
func parseDate(value *string) (*time.Time, error) {
	if value == nil || *value == "" {
		return nil, nil
	}

	for _, layout := range []string{time.DateOnly, time.RFC3339} {
		if date, err := time.Parse(layout, *value); err == nil {
			date = date.UTC()

			return &date, nil
		}
	}

	return nil, invalid("date")
}
