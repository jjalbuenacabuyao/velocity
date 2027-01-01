package models

import (
	"context"
	"slices"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"

	"app/events"
)

type Sprint struct {
	ID             uuid.UUID  `json:"id"`
	WorkspaceID    uuid.UUID  `json:"workspaceId"`
	TeamID         uuid.UUID  `json:"teamId"`
	SprintStatusID *uuid.UUID `json:"sprintStatusId"`
	CreatedByID    *uuid.UUID `json:"createdById"`
	Title          string     `json:"title"`
	Description    string     `json:"description"`
	StartDate      *time.Time `json:"startDate"`
	EndDate        *time.Time `json:"endDate"`
	Capacity       *int       `json:"capacity"`
	// StartedAt and FinishedAt are when it really was, for the reports. Nobody
	// has to keep to the dates.
	StartedAt  *time.Time `json:"-"`
	FinishedAt *time.Time `json:"-"`
	CreatedAt  time.Time  `json:"createdAt"`
	UpdatedAt  time.Time  `json:"updatedAt"`
}

type SprintProgress struct {
	Sprint
	Progress
}

// SprintNotHidden is true of a sprint that isn't someone else's draft. It takes
// the user's ID and SprintDraft.
const SprintNotHidden = `sprints.created_by_id = ? or not exists (
	select 1 from sprint_statuses
	where sprint_statuses.id = sprints.sprint_status_id and sprint_statuses.sprint_status_type = ?
)`

func VisibleSprints(query *model.Builder[Sprint], userID uuid.UUID) *model.Builder[Sprint] {
	return query.WhereRaw(SprintNotHidden, userID, SprintDraft)
}

// Viewers picks from the users those who may see the sprint.
func (s Sprint) Viewers(ctx context.Context, among []uuid.UUID) ([]uuid.UUID, error) {
	draft, err := s.IsDraft(ctx)
	if err != nil {
		return nil, err
	}
	if draft {
		among = slices.DeleteFunc(slices.Clone(among), func(id uuid.UUID) bool {
			return s.CreatedByID == nil || id != *s.CreatedByID
		})
	}

	return TeamViewers(ctx, s.WorkspaceID, s.TeamID, among)
}

// IsReporter says whether the user only reports to the sprint's team, and so may
// only read of their own issues. A workspace admin reads of them all.
func (s Sprint) IsReporter(ctx context.Context, workspace *Workspace, userID uuid.UUID) (bool, error) {
	role, err := workspace.RoleOf(ctx, userID)
	if err != nil || role == RoleAdmin {
		return false, err
	}

	team := Team{ID: s.TeamID}
	teamRole, err := team.RoleOf(ctx, userID)

	return teamRole == TeamRoleReporter, err
}

// MovedSprint adds to the history of the sprint the issue left and of the one it
// joined, and tells their followers. Call it inside the change's transaction.
func (i *Issue) MovedSprint(ctx context.Context, actor *User, from, to *uuid.UUID) error {
	sides := []struct {
		sprintID *uuid.UUID
		verb     string
	}{{from, "removed"}, {to, "added"}}
	for _, side := range sides {
		if side.sprintID == nil {
			continue
		}
		sprint, err := model.Query[Sprint]().WhereEq("id", *side.sprintID).First(ctx)
		if err != nil {
			return err
		}

		change := Change{Field: ActivityIssues, Message: side.verb + " " + i.IssueKey, Issue: i}
		if err := sprint.Record(ctx, &actor.ID, change); err != nil {
			return err
		}
		if err := sprint.NotifyFollowers(ctx, actor, NotificationActivity, change); err != nil {
			return err
		}
		if err := event.Dispatch(ctx, sprint.FeedChanged()); err != nil {
			return err
		}
	}

	return nil
}

// Reached saves when the sprint started and finished, now that it is in the stage.
// One that skips being active has done both at once.
func (s *Sprint) Reached(ctx context.Context, stage SprintStatusType, at time.Time) error {
	started := s.StartedAt
	var finished *time.Time
	switch stage {
	case SprintActive, SprintDone:
		if started == nil {
			started = &at
		}
		if stage == SprintDone {
			finished = &at
		}
	default:
		started = nil
	}

	return model.Update(ctx, s, db.Values{"started_at": started, "finished_at": finished})
}

// Delete takes the sprint's issues out of it, so that their history says so,
// and deletes it. It returns the sprint's files, for DeleteAttachmentFiles once
// the transaction commits. Call it with the workspace locked.
func (s *Sprint) Delete(ctx context.Context, actor *User) ([]Attachment, error) {
	wasPrivate, err := s.IsDraft(ctx)
	if err != nil {
		return nil, err
	}
	files, err := model.Query[Attachment]().WhereEq("sprint_id", s.ID).Get(ctx)
	if err != nil {
		return nil, err
	}
	issues, err := model.Query[Issue]().WhereEq("sprint_id", s.ID).Get(ctx)
	if err != nil {
		return nil, err
	}

	change := Change{Field: ActivitySprint, Message: "removed from sprint"}
	for _, issue := range issues {
		if err := model.Update(ctx, &issue, db.Values{"sprint_id": nil}); err != nil {
			return nil, err
		}
		if err := issue.Record(ctx, actor.ID, change); err != nil {
			return nil, err
		}
		if err := issue.NotifyFollowers(ctx, actor, NotificationActivity, change); err != nil {
			return nil, err
		}
		if err := event.Dispatch(ctx, events.IssueChanged{WorkspaceID: s.WorkspaceID, IssueID: issue.ID}); err != nil {
			return nil, err
		}
	}

	if err := model.Delete(ctx, s); err != nil {
		return nil, err
	}

	return files, event.Dispatch(ctx, events.SprintDeleted{
		WorkspaceID: s.WorkspaceID,
		SprintID:    s.ID,
		TeamID:      s.TeamID,
		CreatedByID: s.CreatedByID,
		WasPrivate:  wasPrivate,
	})
}

// DeleteDraftsOf deletes the user's draft sprints in the workspace, or in one of
// its teams. Only they may see a draft, so once they've left there is nobody
// who could, and its issues would be stuck in it. Call it with the workspace
// locked.
func (w *Workspace) DeleteDraftsOf(ctx context.Context, actor *User, userID uuid.UUID, teamID *uuid.UUID) ([]Attachment, error) {
	query := model.Query[Sprint]().
		WhereEq("workspace_id", w.ID).
		WhereEq("created_by_id", userID).
		WhereIn("sprint_status_id", db.Table("sprint_statuses").
			WhereEq("sprint_status_type", SprintDraft).
			Select("id"))
	if teamID != nil {
		query = query.WhereEq("team_id", *teamID)
	}
	drafts, err := query.Get(ctx)
	if err != nil {
		return nil, err
	}

	var files []Attachment
	for _, draft := range drafts {
		gone, err := draft.Delete(ctx, actor)
		if err != nil {
			return files, err
		}
		files = append(files, gone...)
	}

	return files, nil
}

// IsDraft says whether the sprint is a draft, which is its creator's alone. It
// is what VisibleSprints leaves out for everyone else.
func (s Sprint) IsDraft(ctx context.Context) (bool, error) {
	return s.IsIn(ctx, SprintDraft)
}

func (s Sprint) IsIn(ctx context.Context, stage SprintStatusType) (bool, error) {
	if s.SprintStatusID == nil {
		return false, nil
	}

	return db.Table("sprint_statuses").
		WhereEq("id", *s.SprintStatusID).
		WhereEq("sprint_status_type", stage).
		Exists(ctx)
}

// VisibleSprint finds the team's sprint, unless it's someone else's draft.
func (t *Team) VisibleSprint(ctx context.Context, user *User, id uuid.UUID) (Sprint, error) {
	return VisibleSprints(model.Related[Sprint](t, "sprints"), user.ID).Find(ctx, id)
}

// OtherActiveSprint is the title of the team's active sprint, or empty when it
// has none besides the sprint given.
func (t *Team) OtherActiveSprint(ctx context.Context, sprintID uuid.UUID) (string, error) {
	title, err := db.Table("sprints").
		Join("sprint_statuses", "sprint_statuses.id", "=", "sprints.sprint_status_id").
		WhereEq("sprints.team_id", t.ID).
		Where("sprints.id", "!=", sprintID).
		WhereEq("sprint_statuses.sprint_status_type", SprintActive).
		Value[string](ctx, "sprints.title")
	if db.IsNotFound(err) {
		return "", nil
	}

	return title, err
}
