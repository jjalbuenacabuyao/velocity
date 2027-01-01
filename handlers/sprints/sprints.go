package sprints

import (
	"context"
	"fmt"
	"net/http"
	"time"
	"uuid"

	"go.laravel.com/broadcast"
	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/events"
	"app/handlers/access"
	"app/models"
	"app/policies"
)

const maxCapacity = 1_000_000

type StoreSprint struct {
	Title          string     `json:"title"`
	Description    string     `json:"description"`
	StartDate      *string    `json:"startDate"`
	EndDate        *string    `json:"endDate"`
	Capacity       *int       `json:"capacity"`
	SprintStatusID *uuid.UUID `json:"sprintStatusId"`
}

func (f *StoreSprint) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Max(20000)),
	)
}

type UpdateSprint struct {
	Title          validation.Sometimes[string]    `json:"title"`
	Description    validation.Sometimes[*string]   `json:"description"`
	StartDate      validation.Sometimes[*string]   `json:"startDate"`
	EndDate        validation.Sometimes[*string]   `json:"endDate"`
	Capacity       validation.Sometimes[*int]      `json:"capacity"`
	SprintStatusID validation.Sometimes[uuid.UUID] `json:"sprintStatusId"`
}

func (f *UpdateSprint) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Max(20000)),
	)
}

func Index(r *web.Request) *web.Response {
	_, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	sprints, err := visible(r, &team)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(sprints)
}

func Progress(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	sprints, err := visible(r, &team)
	if err != nil {
		return web.Fail(err)
	}

	ids := make([]uuid.UUID, len(sprints))
	for i, sprint := range sprints {
		ids[i] = sprint.ID
	}
	visibility, err := workspace.VisibilityOf(r, r.User[models.User]())
	if err != nil {
		return web.Fail(err)
	}
	progress, err := models.ProgressBy(r, "sprint_id", ids, visibility)
	if err != nil {
		return web.Fail(err)
	}

	result := make([]models.SprintProgress, len(sprints))
	for i, sprint := range sprints {
		result[i] = models.SprintProgress{Sprint: sprint, Progress: progress[sprint.ID]}
	}

	return web.JSON(result)
}

// Issues lists the sprint's top-level issues that the user may see.
func Issues(r *web.Request) *web.Response {
	workspace, sprint, err := access.Sprint(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	role, err := workspace.RoleOf(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}
	visibility, err := workspace.VisibilityFor(r, user, role)
	if err != nil {
		return web.Fail(err)
	}

	issues, err := visibility.Scope(db.Table("issues").
		WhereEq("issues.sprint_id", sprint.ID).
		WhereNull("issues.parent_issue_id")).
		OrderBy("issues.created_at").
		OrderBy("issues.id").
		Get[models.Issue](r)
	if err != nil {
		return web.Fail(err)
	}

	described, err := models.DescribeIssues(r, issues, visibility)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described)
}

func Store(r *web.Request) *web.Response {
	workspace, team, err := access.Team(r, policies.ManageTeam)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreSprint]()
	if err != nil {
		return web.Fail(err)
	}

	var sprint models.Sprint
	err = db.Transaction(r, func(ctx context.Context) error {
		sprint, err = Create(ctx, &workspace, &team, r.User[models.User](), form)

		return err
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(sprint)
}

// Create makes the team's sprint, for the user who may manage the team. Call
// it inside a transaction.
func Create(ctx context.Context, workspace *models.Workspace, team *models.Team, user *models.User, form StoreSprint) (models.Sprint, error) {
	sprint := models.Sprint{
		WorkspaceID: workspace.ID,
		TeamID:      team.ID,
		CreatedByID: &user.ID,
		Title:       form.Title,
		Description: models.SanitizeDescription(form.Description),
		Capacity:    form.Capacity,
	}
	var startOK, endOK bool
	sprint.StartDate, startOK = models.ParseDate(form.StartDate)
	sprint.EndDate, endOK = models.ParseDate(form.EndDate)
	if !startOK || !endOK {
		return sprint, web.Errorf(http.StatusBadRequest, "Invalid date")
	}
	if err := check(sprint.StartDate, sprint.EndDate, sprint.Capacity); err != nil {
		return sprint, err
	}

	if err := workspace.Lock(ctx); err != nil {
		return sprint, err
	}

	var status models.SprintStatus
	var err error
	if form.SprintStatusID != nil {
		status, err = statusIn(ctx, workspace, team, *form.SprintStatusID, uuid.UUID{})
	} else {
		// A new sprint is a draft, private to its creator, unless the
		// workspace has no draft status left.
		status, err = model.Related[models.SprintStatus](workspace, "sprint_statuses").
			WhereEq("sprint_status_type", models.SprintDraft).OrderBy("sort_order").First(ctx)
		if db.IsNotFound(err) {
			err = nil
		}
	}
	if err != nil {
		return sprint, err
	}
	if status.ID != (uuid.UUID{}) {
		sprint.SprintStatusID = &status.ID
	}

	if err := model.Create(ctx, &sprint); err != nil {
		return sprint, err
	}
	created := models.Change{Field: models.ActivityCreated, Message: "created this sprint"}
	if err := sprint.Record(ctx, &user.ID, created); err != nil {
		return sprint, err
	}
	if status.ID != (uuid.UUID{}) {
		if err := sprint.Reached(ctx, status.SprintStatusType, time.Now().UTC()); err != nil {
			return sprint, err
		}
		if err := sprint.EnteredStage(ctx, user, status.SprintStatusType); err != nil {
			return sprint, err
		}
	}

	return sprint, event.Dispatch(ctx, events.SprintChanged{WorkspaceID: workspace.ID, SprintID: sprint.ID, WasPrivate: true})
}

func Update(r *web.Request) *web.Response {
	workspace, team, sprint, err := managed(r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateSprint]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		// Read it again now that nothing else can change it.
		sprint, err = team.VisibleSprint(ctx, user, sprint.ID)
		if err != nil {
			return err
		}

		return save(ctx, &workspace, &team, &sprint, user, form, time.Now().UTC())
	})
	if db.IsNotFound(err) {
		return web.Abort(http.StatusNotFound)
	}
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(sprint)
}

// save makes the changes the form sends, records and tells of them. The time is
// when they were made, for the reports. Call it inside a transaction, with the
// workspace locked.
func save(ctx context.Context, workspace *models.Workspace, team *models.Team, sprint *models.Sprint, user *models.User, form UpdateSprint, at time.Time) error {
	wasPrivate, err := sprint.IsDraft(ctx)
	if err != nil {
		return err
	}
	var before *uuid.UUID
	if sprint.SprintStatusID != nil {
		id := *sprint.SprintStatusID
		before = &id
	}
	description := sprint.Description
	changes, err := apply(ctx, workspace, team, sprint, form)
	if err != nil {
		return err
	}
	mentioned, err := models.NewlyMentioned(ctx, sprint, user, description, sprint.Description)
	if err != nil {
		return err
	}
	for i := range changes {
		if changes[i].Field == models.ActivityDescription {
			changes[i].Told = mentioned
		}
	}
	if err := record(ctx, sprint, user, changes); err != nil {
		return err
	}
	if err := models.NotifyMentioned(ctx, sprint, user, mentioned); err != nil {
		return err
	}
	if wasPrivate {
		if err := sprint.PublishMentions(ctx, user); err != nil {
			return err
		}
	}
	if statusID, ok := form.SprintStatusID.Get(); ok {
		stage, entered, err := stageEntered(ctx, before, statusID)
		if err != nil {
			return err
		}
		if entered {
			if err := sprint.Reached(ctx, stage, at); err != nil {
				return err
			}
			if err := sprint.EnteredStage(ctx, user, stage); err != nil {
				return err
			}
		}
	}

	return event.Dispatch(ctx, events.SprintChanged{WorkspaceID: workspace.ID, SprintID: sprint.ID, WasPrivate: wasPrivate})
}

func Destroy(r *web.Request) *web.Response {
	workspace, _, sprint, err := managed(r)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		if err := sprint.Trash(ctx, user); err != nil {
			return err
		}
		// The trash has its files now.
		_, err := sprint.Delete(broadcast.ToOthers(ctx), user)

		return err
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// record adds the changes to the sprint's history and tells its followers.
func record(ctx context.Context, sprint *models.Sprint, user *models.User, changes []models.Change) error {
	if len(changes) == 0 {
		return nil
	}
	if err := sprint.Record(ctx, &user.ID, changes...); err != nil {
		return err
	}
	if err := sprint.NotifyFollowers(ctx, user, models.NotificationActivity, changes...); err != nil {
		return err
	}

	return event.Dispatch(ctx, sprint.FeedChanged())
}

func managed(r *web.Request) (models.Workspace, models.Team, models.Sprint, error) {
	var none models.Sprint

	workspace, team, err := access.Team(r, policies.ManageTeam)
	if err != nil {
		return workspace, team, none, err
	}

	sprint, err := models.VisibleSprints(model.Related[models.Sprint](&team, "sprints"), r.User[models.User]().ID).
		FromRoute(r, "sprint")

	return workspace, team, sprint, err
}

func visible(r *web.Request, team *models.Team) ([]models.Sprint, error) {
	return models.VisibleSprints(model.Related[models.Sprint](team, "sprints"), r.User[models.User]().ID).
		OrderBy("created_at").OrderBy("id").Get(r)
}

// apply saves the fields the form sends, and reports which of them changed.
func apply(ctx context.Context, workspace *models.Workspace, team *models.Team, sprint *models.Sprint, form UpdateSprint) ([]models.Change, error) {
	values := db.Values{}
	var changes []models.Change
	change := func(field models.ActivityField, format string, args ...any) {
		changes = append(changes, models.Change{Field: field, Message: fmt.Sprintf(format, args...)})
	}
	start, end, capacity := sprint.StartDate, sprint.EndDate, sprint.Capacity

	if title, ok := form.Title.Get(); ok {
		values["title"] = title
		if title != sprint.Title {
			change(models.ActivityTitle, "changed title to %q", title)
		}
	}
	if description, ok := form.Description.Get(); ok {
		clean := ""
		if description != nil {
			clean = models.SanitizeDescription(*description)
		}
		values["description"] = clean
		if clean != sprint.Description {
			change(models.ActivityDescription, "updated description")
		}
	}

	dates := []struct {
		sent   validation.Sometimes[*string]
		target **time.Time
		column string
		name   string
		field  models.ActivityField
	}{
		{form.StartDate, &start, "start_date", "start date", models.ActivityStartDate},
		{form.EndDate, &end, "end_date", "due date", models.ActivityDueDate},
	}
	for _, date := range dates {
		value, ok := date.sent.Get()
		if !ok {
			continue
		}
		parsed, valid := models.ParseDate(value)
		if !valid {
			return nil, web.Errorf(http.StatusBadRequest, "Invalid date")
		}
		switch current := *date.target; {
		case parsed == nil && current != nil:
			change(date.field, "removed %s", date.name)
		case parsed != nil && (current == nil || !current.Equal(*parsed)):
			change(date.field, "set %s to %s", date.name, parsed.Format("Jan 2, 2006"))
		}
		*date.target, values[date.column] = parsed, parsed
	}

	if value, ok := form.Capacity.Get(); ok {
		switch {
		case value == nil && capacity != nil:
			change(models.ActivityCapacity, "removed capacity")
		case value != nil && (capacity == nil || *capacity != *value):
			change(models.ActivityCapacity, "set capacity to %d points", *value)
		}
		capacity, values["capacity"] = value, value
	}
	if statusID, ok := form.SprintStatusID.Get(); ok {
		status, err := statusIn(ctx, workspace, team, statusID, sprint.ID)
		if err != nil {
			return nil, err
		}
		values["sprint_status_id"] = status.ID
		if sprint.SprintStatusID == nil || *sprint.SprintStatusID != status.ID {
			change(models.ActivityStatus, "changed status to %s", status.Name)
		}
	}

	if err := check(start, end, capacity); err != nil {
		return nil, err
	}
	if len(values) == 0 {
		return nil, nil
	}

	return changes, model.Update(ctx, sprint, values)
}

// statusIn finds the workspace's status that a sprint of the team is to have.
// Only one sprint of a team can be active.
func statusIn(ctx context.Context, workspace *models.Workspace, team *models.Team, id, sprintID uuid.UUID) (models.SprintStatus, error) {
	status, err := model.Related[models.SprintStatus](workspace, "sprint_statuses").Find(ctx, id)
	if db.IsNotFound(err) {
		return status, web.Errorf(http.StatusBadRequest, "Invalid sprint status")
	}
	if err != nil || status.SprintStatusType != models.SprintActive {
		return status, err
	}

	active, err := team.OtherActiveSprint(ctx, sprintID)
	if err == nil && active != "" {
		err = web.Errorf(http.StatusBadRequest, "“%s” is still active. Finish it before you start another sprint.", active)
	}

	return status, err
}

// stageEntered is the stage of the status a sprint moves to, when it isn't the
// stage it was in.
func stageEntered(ctx context.Context, from *uuid.UUID, to uuid.UUID) (models.SprintStatusType, bool, error) {
	stage := func(id uuid.UUID) (models.SprintStatusType, error) {
		return db.Table("sprint_statuses").WhereEq("id", id).Value[models.SprintStatusType](ctx, "sprint_status_type")
	}

	next, err := stage(to)
	if err != nil || from == nil {
		return next, err == nil, err
	}
	if *from == to {
		return next, false, nil
	}
	previous, err := stage(*from)
	if db.IsNotFound(err) {
		return next, true, nil
	}

	return next, err == nil && previous != next, err
}

func check(start, end *time.Time, capacity *int) error {
	switch {
	case start != nil && end != nil && end.Before(*start):
		return web.Errorf(http.StatusBadRequest, "End date must not be before start date")
	case capacity != nil && (*capacity < 0 || *capacity > maxCapacity):
		return web.Errorf(http.StatusBadRequest, "Invalid capacity")
	}

	return nil
}
