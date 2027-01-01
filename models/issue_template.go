package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

// IssueTemplate is what a new issue of some kind starts out with, such as a bug
// report. What it leaves empty is up to whoever files the issue.
type IssueTemplate struct {
	ID              uuid.UUID  `json:"id"`
	WorkspaceID     uuid.UUID  `json:"workspaceId"`
	StatusID        *uuid.UUID `json:"statusId"`
	PriorityLevelID *uuid.UUID `json:"priorityLevelId"`
	AssigneeID      *uuid.UUID `json:"assigneeId"`
	Name            string     `json:"name"`
	Title           string     `json:"title"`
	Description     string     `json:"description"`
	CreatedAt       time.Time  `json:"createdAt"`
	UpdatedAt       time.Time  `json:"updatedAt"`

	Tags []Tag `json:"-" model:"belongs_to_many,table=issue_template_tag"`
}

type IssueTemplateDetails struct {
	IssueTemplate
	TagIDs []uuid.UUID `json:"tagIds"`
}

// DescribeTemplates gives each template its tags. It leaves out an assignee who
// has left the workspace since, as an issue can't be given to them.
func (w *Workspace) DescribeTemplates(ctx context.Context, templates []IssueTemplate) ([]IssueTemplateDetails, error) {
	members, err := db.Table("workspace_user").WhereEq("workspace_id", w.ID).Pluck[uuid.UUID](ctx, "user_id")
	if err != nil {
		return nil, err
	}
	isMember := make(map[uuid.UUID]bool, len(members))
	for _, id := range members {
		isMember[id] = true
	}

	details := make([]IssueTemplateDetails, len(templates))
	for i, template := range templates {
		tags, err := model.Related[Tag](&template, "tags").OrderBy("tags.id").Get(ctx)
		if err != nil {
			return nil, err
		}
		if template.AssigneeID != nil && !isMember[*template.AssigneeID] {
			template.AssigneeID = nil
		}

		details[i] = IssueTemplateDetails{IssueTemplate: template, TagIDs: make([]uuid.UUID, len(tags))}
		for j, tag := range tags {
			details[i].TagIDs[j] = tag.ID
		}
	}

	return details, nil
}
