// Package sprints is a team's sprints. The team's members can see them, except
// other people's drafts; its leads and the workspace's admins manage them.
package sprints

import (
	"context"
	"net/http"
	"time"
	"uuid"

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

// The most story points a sprint can be planned for.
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
		rule.Field(&f.Description, rule.Max(10000)),
	)
}

// UpdateSprint changes only the fields the request sends.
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
		rule.Field(&f.Description, rule.Max(10000)),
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

// Progress lists them with how far their issues have got.
func Progress(r *web.Request) *web.Response {
	_, team, err := access.Team(r, policies.ViewTeam)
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
	progress, err := models.ProgressBy(r, "sprint_id", ids)
	if err != nil {
		return web.Fail(err)
	}

	result := make([]models.SprintProgress, len(sprints))
	for i, sprint := range sprints {
		result[i] = models.SprintProgress{Sprint: sprint, Progress: progress[sprint.ID]}
	}

	return web.JSON(result)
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

	sprint := models.Sprint{
		WorkspaceID: workspace.ID,
		TeamID:      team.ID,
		CreatedByID: &r.User[models.User]().ID,
		Title:       form.Title,
		Description: form.Description,
		Capacity:    form.Capacity,
	}
	var startOK, endOK bool
	sprint.StartDate, startOK = models.ParseDate(form.StartDate)
	sprint.EndDate, endOK = models.ParseDate(form.EndDate)
	if !startOK || !endOK {
		return web.Fail(web.Errorf(http.StatusBadRequest, "Invalid date"))
	}
	if err := check(sprint.StartDate, sprint.EndDate, sprint.Capacity); err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		var status models.SprintStatus
		var err error
		if form.SprintStatusID != nil {
			status, err = statusIn(ctx, &workspace, &team, *form.SprintStatusID, uuid.UUID{})
		} else {
			// A new sprint is a draft, private to its creator, unless the
			// workspace has no draft status left.
			status, err = model.Related[models.SprintStatus](&workspace, "sprint_statuses").
				WhereEq("sprint_status_type", models.SprintDraft).OrderBy("sort_order").First(ctx)
			if db.IsNotFound(err) {
				err = nil
			}
		}
		if err != nil {
			return err
		}
		if status.ID != (uuid.UUID{}) {
			sprint.SprintStatusID = &status.ID
		}

		if err := model.Create(ctx, &sprint); err != nil {
			return err
		}

		return event.Dispatch(ctx, events.SprintChanged{WorkspaceID: workspace.ID, SprintID: sprint.ID, WasPrivate: true})
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.Created(sprint)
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

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		// Read it again now that nothing else can change it.
		sprint, err = models.VisibleSprints(model.Related[models.Sprint](&team, "sprints"), r.User[models.User]().ID).
			Find(ctx, sprint.ID)
		if err != nil {
			return err
		}

		wasPrivate, err := sprint.IsDraft(ctx)
		if err != nil {
			return err
		}
		if err := apply(ctx, &workspace, &team, &sprint, form); err != nil {
			return err
		}

		return event.Dispatch(ctx, events.SprintChanged{WorkspaceID: workspace.ID, SprintID: sprint.ID, WasPrivate: wasPrivate})
	})
	if db.IsNotFound(err) {
		return web.Abort(http.StatusNotFound)
	}
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(sprint)
}

// Destroy removes the sprint. Its issues go back to the backlog.
func Destroy(r *web.Request) *web.Response {
	workspace, team, sprint, err := managed(r)
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		wasPrivate, err := sprint.IsDraft(ctx)
		if err != nil {
			return err
		}
		if err := model.Delete(ctx, &sprint); err != nil {
			return err
		}

		return event.Dispatch(ctx, events.SprintDeleted{
			WorkspaceID: workspace.ID,
			SprintID:    sprint.ID,
			TeamID:      team.ID,
			CreatedByID: sprint.CreatedByID,
			WasPrivate:  wasPrivate,
		})
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// managed returns the sprint in the route if the user manages its team and can
// see it.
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

// visible lists the team's sprints that the user may see, oldest first.
func visible(r *web.Request, team *models.Team) ([]models.Sprint, error) {
	return models.VisibleSprints(model.Related[models.Sprint](team, "sprints"), r.User[models.User]().ID).
		OrderBy("created_at").OrderBy("id").Get(r)
}

// apply writes the request's changes to the sprint.
func apply(ctx context.Context, workspace *models.Workspace, team *models.Team, sprint *models.Sprint, form UpdateSprint) error {
	values := db.Values{}
	start, end, capacity := sprint.StartDate, sprint.EndDate, sprint.Capacity

	if title, ok := form.Title.Get(); ok {
		values["title"] = title
	}
	if description, ok := form.Description.Get(); ok {
		values["description"] = ""
		if description != nil {
			values["description"] = *description
		}
	}
	if value, ok := form.StartDate.Get(); ok {
		date, valid := models.ParseDate(value)
		if !valid {
			return web.Errorf(http.StatusBadRequest, "Invalid date")
		}
		start, values["start_date"] = date, date
	}
	if value, ok := form.EndDate.Get(); ok {
		date, valid := models.ParseDate(value)
		if !valid {
			return web.Errorf(http.StatusBadRequest, "Invalid date")
		}
		end, values["end_date"] = date, date
	}
	if value, ok := form.Capacity.Get(); ok {
		capacity, values["capacity"] = value, value
	}
	if statusID, ok := form.SprintStatusID.Get(); ok {
		status, err := statusIn(ctx, workspace, team, statusID, sprint.ID)
		if err != nil {
			return err
		}
		values["sprint_status_id"] = status.ID
	}

	if err := check(start, end, capacity); err != nil {
		return err
	}
	if len(values) == 0 {
		return nil
	}

	return model.Update(ctx, sprint, values)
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

	taken, err := team.HasOtherActiveSprint(ctx, sprintID)
	if err == nil && taken {
		err = web.Errorf(http.StatusBadRequest, "This team already has an active sprint")
	}

	return status, err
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
