package models

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
)

type Workspace struct {
	ID          uuid.UUID  `json:"id"`
	Name        string     `json:"name"`
	Description string     `json:"description"`
	CreatedByID *uuid.UUID `json:"createdById"`
	CreatedAt   time.Time  `json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`

	Members        []WorkspaceUser `json:"-" model:"belongs_to_many,table=workspace_user,related_column=user_id"`
	Statuses       []Status        `json:"-" model:"has_many"`
	SprintStatuses []SprintStatus  `json:"-" model:"has_many"`
	PriorityLevels []PriorityLevel `json:"-" model:"has_many"`
	Tags           []Tag           `json:"-" model:"has_many"`
	CustomFields   []CustomField   `json:"-" model:"has_many"`
	IssueTemplates []IssueTemplate `json:"-" model:"has_many"`
	Teams          []Team          `json:"-" model:"has_many"`
	Issues         []Issue         `json:"-" model:"has_many"`
	Projects       []Project       `json:"-" model:"has_many"`
	Pages          []Page          `json:"-" model:"has_many"`
	Automations    []Automation    `json:"-" model:"has_many"`
	ScrumTasks     []ScrumTask     `json:"-" model:"has_many"`
	ScrumSeries    []ScrumSeries   `json:"-" model:"has_many"`
}

type WorkspaceRole string

const (
	RoleAdmin  WorkspaceRole = "admin"
	RoleMember WorkspaceRole = "member"
)

type Membership struct {
	Role      WorkspaceRole
	CreatedAt time.Time
}

type WorkspaceUser struct {
	User
	Join Membership `json:"-" model:"join"`
}

type Member struct {
	User
	Role WorkspaceRole `json:"role"`
}

// Lock holds the workspace's row until the transaction ends, so changes that
// depend on who is in it, or in its teams, happen one at a time.
func (w *Workspace) Lock(ctx context.Context) error {
	_, err := model.Query[Workspace]().WhereEq("id", w.ID).LockForUpdate().First(ctx)

	return err
}

// Purge deletes the workspace, and with it everything that belongs to it. It
// returns the attachments whose files should be removed once the transaction
// has committed. Call it inside one, with the workspace locked.
func (w *Workspace) Purge(ctx context.Context) ([]Attachment, error) {
	files, err := model.Query[Attachment]().
		WhereRaw(`issue_id in (select id from issues where workspace_id = ?)
			or sprint_id in (select id from sprints where workspace_id = ?)`, w.ID, w.ID).
		Get(ctx)
	if err != nil {
		return nil, err
	}

	trashed, err := TrashedFiles(ctx, "workspace_id = ?", w.ID)
	if err != nil {
		return nil, err
	}

	return append(files, trashed...), model.Delete(ctx, w)
}

func (w *Workspace) RoleOf(ctx context.Context, userID uuid.UUID) (WorkspaceRole, error) {
	user, err := model.Related[WorkspaceUser](w, "members").Find(ctx, userID)
	if db.IsNotFound(err) {
		return "", nil
	}
	if err != nil {
		return "", err
	}

	return user.Join.Role, nil
}
