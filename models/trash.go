package models

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"time"
	"uuid"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"

	"app/events"
)

// TrashDays is how long something deleted can be restored.
const TrashDays = 30

type TrashType string

const (
	TrashedIssue   TrashType = "issue"
	TrashedProject TrashType = "project"
	TrashedSprint  TrashType = "sprint"
	TrashedPage    TrashType = "page"
)

var trashTables = map[TrashType]string{
	TrashedIssue:   "issues",
	TrashedProject: "projects",
	TrashedSprint:  "sprints",
	TrashedPage:    "pages",
}

// TrashedItem is something deleted, under the ID it had. Its rows are really
// gone from their tables and wait here, so nothing else has to leave them out.
type TrashedItem struct {
	ID          uuid.UUID         `json:"id"`
	WorkspaceID uuid.UUID         `json:"workspaceId"`
	TeamID      *uuid.UUID        `json:"teamId"`
	CreatedByID *uuid.UUID        `json:"-"`
	DeletedByID *uuid.UUID        `json:"-"`
	Type        TrashType         `json:"type"`
	Title       string            `json:"title"`
	IssueKey    *string           `json:"issueKey"`
	IsDraft     bool              `json:"-"`
	Snapshot    db.JSON[Snapshot] `json:"-"`
	// CreatedAt is when it was deleted.
	CreatedAt time.Time `json:"deletedAt"`
	UpdatedAt time.Time `json:"-"`
}

// ActiveSprintError says why an active sprint can't come back now.
type ActiveSprintError struct{ Title string }

func (e *ActiveSprintError) Error() string {
	return fmt.Sprintf("Finish %q first: a team has one active sprint at a time", e.Title)
}

var (
	// ErrNotRestorable is for something whose team or workspace has no place
	// for it.
	ErrNotRestorable = errors.New("This can't be restored any more")
	// ErrNoStatus is for when every status of the kind it had is gone. Another
	// kind would say something else of it, and could show a draft to everyone.
	ErrNoStatus = errors.New("Its kind of status is gone. Add one in the settings, then restore it")
)

// Trash keeps the issue for restoring. Like the others, call it inside the
// deletion's transaction, with the workspace locked, before changing anything.
func (i *Issue) Trash(ctx context.Context, actor *User) error {
	stage, err := db.Table("statuses").WhereEq("id", i.StatusID).Value[int](ctx, "status_type")
	if err != nil {
		return err
	}

	return trash(ctx, actor, stage, TrashedItem{
		ID: i.ID, WorkspaceID: i.WorkspaceID, TeamID: &i.TeamID, CreatedByID: i.CreatedByID,
		Type: TrashedIssue, Title: i.Title, IssueKey: &i.IssueKey,
	})
}

func (p *Project) Trash(ctx context.Context, actor *User) error {
	return trash(ctx, actor, 0, TrashedItem{
		ID: p.ID, WorkspaceID: p.WorkspaceID, TeamID: &p.TeamID, CreatedByID: p.CreatedByID,
		Type: TrashedProject, Title: p.Name,
	})
}

func (s *Sprint) Trash(ctx context.Context, actor *User) error {
	draft, err := s.IsDraft(ctx)
	if err != nil {
		return err
	}
	stage := int(SprintPlanning)
	if s.SprintStatusID != nil {
		stage, err = db.Table("sprint_statuses").WhereEq("id", *s.SprintStatusID).Value[int](ctx, "sprint_status_type")
		if err != nil {
			return err
		}
	}

	return trash(ctx, actor, stage, TrashedItem{
		ID: s.ID, WorkspaceID: s.WorkspaceID, TeamID: &s.TeamID, CreatedByID: s.CreatedByID,
		Type: TrashedSprint, Title: s.Title, IsDraft: draft,
	})
}

func (p *Page) Trash(ctx context.Context, actor *User) error {
	return trash(ctx, actor, 0, TrashedItem{
		ID: p.ID, WorkspaceID: p.WorkspaceID, TeamID: p.TeamID, CreatedByID: p.CreatedByID,
		Type: TrashedPage, Title: p.Title,
	})
}

func trash(ctx context.Context, actor *User, stage int, item TrashedItem) error {
	snapshot, err := TakeSnapshot(ctx, trashTables[item.Type], item.ID)
	if err != nil {
		return err
	}
	if len(snapshot.Rows) == 0 {
		return &db.NotFoundError{}
	}
	snapshot.Stage = stage
	item.DeletedByID = &actor.ID
	item.Snapshot = db.NewJSON(snapshot)

	return model.Create(ctx, &item)
}

// TrashOf is what the user could delete from the workspace, and so may restore
// or delete for good. It says what policies.EditIssue, ManageProject, ManageTeam
// and ManagePage do. Someone else's draft sprint isn't even an admin's.
func (w *Workspace) TrashOf(user *User, role WorkspaceRole) *model.Builder[TrashedItem] {
	query := model.Query[TrashedItem]().
		WhereEq("workspace_id", w.ID).
		WhereRaw("(not is_draft or created_by_id = ?)", user.ID)
	if role == RoleAdmin {
		return query
	}

	return query.WhereRaw(`(
		(type = ? and team_id is null and created_by_id = ?)
		or exists (
			select 1 from team_user
			where team_user.team_id = trashed_items.team_id and team_user.user_id = ? and (
				team_user.role = ?
				or (type = ? and (team_user.role = ? or trashed_items.created_by_id = ?))
				or (type = ? and trashed_items.created_by_id = ?)
			)
		)
	)`, TrashedPage, user.ID, user.ID,
		TeamRoleLead,
		TrashedIssue, TeamRoleMember, user.ID,
		TrashedPage, user.ID)
}

// TrashedFiles are the files of the trashed items that the condition picks, for
// DeleteAttachmentFiles once they are gone.
func TrashedFiles(ctx context.Context, condition string, args ...any) ([]Attachment, error) {
	ids, err := db.Select[uuid.UUID](ctx, `select (r.value->>'id')::uuid
		from trashed_items
		cross join lateral jsonb_array_elements(snapshot->'rows') as t
		cross join lateral jsonb_array_elements(t.value->'rows') as r
		where t.value->>'table' = 'attachments' and (`+condition+`)`, args...)
	if err != nil {
		return nil, err
	}

	files := make([]Attachment, len(ids))
	for i, id := range ids {
		files[i] = Attachment{ID: id}
	}

	return files, nil
}

// Restore puts the item back with all that went with it, except what belongs to
// something deleted since. It returns the files nothing holds any more. Call it
// inside a transaction, with the workspace locked.
func (t *TrashedItem) Restore(ctx context.Context, actor *User) ([]Attachment, error) {
	snapshot := t.Snapshot.V
	root := snapshot.Root()

	switch t.Type {
	case TrashedIssue:
		if err := t.findStatus(ctx, root, "status_id", "statuses", "status_type", snapshot.Stage); err != nil {
			return nil, err
		}
	case TrashedSprint:
		if err := t.findStatus(ctx, root, "sprint_status_id", "sprint_statuses", "sprint_status_type", snapshot.Stage); err != nil {
			return nil, err
		}
		if SprintStatusType(snapshot.Stage) == SprintActive {
			team := Team{ID: *t.TeamID}
			other, err := team.OtherActiveSprint(ctx, t.ID)
			if err != nil {
				return nil, err
			}
			if other != "" {
				return nil, &ActiveSprintError{Title: other}
			}
		}
	case TrashedPage:
		// Its author's account is gone, and someone has to be able to edit it.
		if t.CreatedByID == nil {
			root.setID("created_by_id", actor.ID)
		}
	}

	files, err := snapshot.Put(ctx)
	if err != nil {
		return nil, err
	}
	there, err := db.Table(trashTables[t.Type]).WhereEq("id", t.ID).Exists(ctx)
	if err != nil {
		return nil, err
	}
	if !there {
		return nil, ErrNotRestorable
	}
	linked, err := relink(ctx, snapshot.Links)
	if err != nil {
		return nil, err
	}

	switch t.Type {
	case TrashedIssue:
		err = restoredIssue(ctx, actor, t.ID, linked)
	case TrashedProject:
		err = regained(ctx, actor, linked, "project_id", Change{Field: ActivityProject, Message: fmt.Sprintf("moved to project %q", t.Title)})
	case TrashedSprint:
		err = restoredSprint(ctx, actor, t, linked)
	}
	if err != nil {
		return nil, err
	}

	return files, model.Delete(ctx, t)
}

// findStatus gives the row another status of the same kind if its own is gone.
func (t *TrashedItem) findStatus(ctx context.Context, root SnapshotRow, column, table, kind string, stage int) error {
	current := root.id(column)
	if current == nil {
		return nil
	}
	there, err := db.Table(table).WhereEq("id", *current).Exists(ctx)
	if err != nil || there {
		return err
	}

	other, err := db.Table(table).
		WhereEq("workspace_id", t.WorkspaceID).
		WhereEq(kind, stage).
		OrderBy("sort_order").
		Value[uuid.UUID](ctx, "id")
	if db.IsNotFound(err) {
		return ErrNoStatus
	}
	if err != nil {
		return err
	}
	root.setID(column, other)

	return nil
}

// An issue only takes back what still fits it: it may have moved to another
// team, project or status since, or have become the original of its original.
var relinkable = map[string]string{
	"issues.project_id":      `exists (select 1 from projects p where p.id = ? and p.team_id = issues.team_id)`,
	"issues.milestone_id":    `exists (select 1 from project_milestones m where m.id = ? and m.project_id = issues.project_id)`,
	"issues.sprint_id":       `exists (select 1 from sprints s where s.id = ? and s.team_id = issues.team_id)`,
	"issues.duplicate_of_id": `not (` + leadsToIssue + `) and exists (select 1 from statuses s where s.id = issues.status_id and s.status_type = 4)`,
}

// relink sets the columns again that nobody has set since, and returns the links
// that took. An issue's project comes before its milestone, as it did when they
// were found.
func relink(ctx context.Context, links []SnapshotLink) ([]SnapshotLink, error) {
	var took []SnapshotLink
	for _, link := range links {
		query := db.Table(link.Table).WhereEq("id", link.ID).WhereNull(link.Column)
		if fits, ok := relinkable[link.Table+"."+link.Column]; ok {
			query = query.WhereRaw(fits, link.Value)
		}
		changed, err := query.Update(ctx, db.Values{link.Column: link.Value})
		if err != nil {
			return nil, err
		}
		if changed > 0 {
			took = append(took, link)
		}
	}

	return took, nil
}

func restoredIssue(ctx context.Context, actor *User, id uuid.UUID, linked []SnapshotLink) error {
	// Its project or sprint may have moved to another team since.
	_, err := db.Exec(ctx, `update issues set
			project_id = (select id from projects p where p.id = issues.project_id and p.team_id = issues.team_id),
			sprint_id = (select id from sprints s where s.id = issues.sprint_id and s.team_id = issues.team_id),
			milestone_id = (select m.id from project_milestones m join projects p on p.id = m.project_id
				where m.id = issues.milestone_id and p.id = issues.project_id and p.team_id = issues.team_id)
		where id = ?`, id)
	if err != nil {
		return err
	}
	issue, err := model.Query[Issue]().WhereEq("id", id).First(ctx)
	if err != nil {
		return err
	}
	if err := issue.Track(ctx); err != nil {
		return err
	}
	change := Change{Field: ActivityCreated, Message: "restored this issue"}
	if err := issue.Record(ctx, actor.ID, change); err != nil {
		return err
	}
	if err := issue.NotifyFollowers(ctx, actor, NotificationActivity, change); err != nil {
		return err
	}
	if err := issue.MovedSprint(ctx, actor, nil, issue.SprintID); err != nil {
		return err
	}
	if err := RecalculateProgress(ctx, &issue.ID); err != nil {
		return err
	}
	if err := RecalculateProgress(ctx, issue.ParentIssueID); err != nil {
		return err
	}

	related, err := db.Select[uuid.UUID](ctx, `select blocked_by_issue_id from issue_blocker where issue_id = ?
		union select issue_id from issue_blocker where blocked_by_issue_id = ?`, id, id)
	if err != nil {
		return err
	}
	for _, link := range linked {
		if link.Table == "issues" && !slices.Contains(related, link.ID) {
			related = append(related, link.ID)
		}
	}
	if err := event.Dispatch(ctx, events.IssueCreated{WorkspaceID: issue.WorkspaceID, IssueID: issue.ID}); err != nil {
		return err
	}
	if len(related) == 0 {
		return nil
	}

	return event.Dispatch(ctx, events.IssueChanged{
		WorkspaceID: issue.WorkspaceID, IssueID: issue.ID, RelatedIssueIDs: related,
	})
}

func restoredSprint(ctx context.Context, actor *User, t *TrashedItem, linked []SnapshotLink) error {
	sprint, err := model.Query[Sprint]().WhereEq("id", t.ID).First(ctx)
	if err != nil {
		return err
	}
	change := Change{Field: ActivityCreated, Message: "restored this sprint"}
	if err := sprint.Record(ctx, &actor.ID, change); err != nil {
		return err
	}
	if err := sprint.NotifyFollowers(ctx, actor, NotificationActivity, change); err != nil {
		return err
	}
	change = Change{Field: ActivitySprint, Message: fmt.Sprintf("added to sprint %q", t.Title)}
	if err := regained(ctx, actor, linked, "sprint_id", change); err != nil {
		return err
	}

	return event.Dispatch(ctx, events.SprintChanged{WorkspaceID: t.WorkspaceID, SprintID: t.ID, WasPrivate: true})
}

// regained records on each issue that it is back in the project or the sprint,
// and tells its followers, who heard that it was taken out.
func regained(ctx context.Context, actor *User, linked []SnapshotLink, column string, change Change) error {
	for _, link := range linked {
		if link.Table != "issues" || link.Column != column {
			continue
		}
		issue, err := model.Query[Issue]().WhereEq("id", link.ID).First(ctx)
		if err != nil {
			return err
		}
		if err := issue.Track(ctx); err != nil {
			return err
		}
		if err := issue.Record(ctx, actor.ID, change); err != nil {
			return err
		}
		if err := issue.NotifyFollowers(ctx, actor, NotificationActivity, change); err != nil {
			return err
		}
		if err := event.Dispatch(ctx, events.IssueChanged{WorkspaceID: issue.WorkspaceID, IssueID: issue.ID}); err != nil {
			return err
		}
	}

	return nil
}

// EmptyOldTrash deletes for good what has been in the trash for TrashDays, and
// returns how much that was.
func EmptyOldTrash(ctx context.Context) (int64, error) {
	before := date.Now(ctx).AddDate(0, 0, -TrashDays)
	var files []Attachment
	var gone int64
	err := db.Transaction(ctx, func(ctx context.Context) error {
		// Locked, so that none is restored while its files are being read.
		ids, err := db.Table("trashed_items").Where("created_at", "<", before).LockForUpdate().Pluck[uuid.UUID](ctx, "id")
		if err != nil || len(ids) == 0 {
			return err
		}
		files, err = TrashedFiles(ctx, "trashed_items.id in (?)", db.In(ids))
		if err != nil {
			return err
		}
		gone, err = db.Table("trashed_items").WhereIn("id", ids).Delete(ctx)

		return err
	})
	if err != nil {
		return 0, err
	}
	DeleteAttachmentFiles(ctx, files)

	return gone, nil
}
