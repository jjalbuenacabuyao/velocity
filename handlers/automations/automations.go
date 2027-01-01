package automations

import (
	"context"
	"net/http"
	"slices"
	"strings"
	"time"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/automation"
	"app/handlers/access"
	"app/models"
	"app/policies"
)

type StoreAutomation struct {
	Name     string         `json:"name"`
	TeamID   uuid.UUID      `json:"teamId"`
	Personal bool           `json:"personal"`
	Enabled  bool           `json:"enabled"`
	Trigger  models.Trigger `json:"trigger"`
	Steps    []models.Step  `json:"steps"`
}

func (f *StoreAutomation) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.TeamID, rule.Required),
	)
}

// UpdateAutomation changes only what the request sends.
type UpdateAutomation struct {
	Name     validation.Sometimes[string]         `json:"name"`
	TeamID   validation.Sometimes[uuid.UUID]      `json:"teamId"`
	Personal validation.Sometimes[bool]           `json:"personal"`
	Enabled  validation.Sometimes[bool]           `json:"enabled"`
	Trigger  validation.Sometimes[models.Trigger] `json:"trigger"`
	Steps    validation.Sometimes[[]models.Step]  `json:"steps"`
}

func (f *UpdateAutomation) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
	)
}

type lastRun struct {
	AutomationID uuid.UUID        `json:"-"`
	ID           uuid.UUID        `json:"id"`
	Status       models.RunStatus `json:"status"`
	StartedAt    time.Time        `json:"startedAt"`
}

type view struct {
	models.Automation
	Actor   *models.Author `json:"actor"`
	CanEdit bool           `json:"canEdit"`
	LastRun *lastRun       `json:"lastRun"`
}

func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	role, err := workspace.RoleOf(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}
	teams, err := workspace.TeamsFor(r, user, role)
	if err != nil {
		return web.Fail(err)
	}
	teamIDs := make([]uuid.UUID, len(teams))
	for i, team := range teams {
		teamIDs[i] = team.ID
	}

	records, err := model.Related[models.Automation](&workspace, "automations").
		WhereIn("team_id", teamIDs).
		Scope(models.AutomationsFor(user.ID)).
		OrderByDesc("updated_at").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	led, err := db.Table("team_user").
		WhereEq("user_id", user.ID).
		WhereEq("role", models.TeamRoleLead).
		WhereIn("team_id", teamIDs).
		Pluck[uuid.UUID](r, "team_id")
	if err != nil {
		return web.Fail(err)
	}
	canEdit := func(record models.Automation) bool {
		return record.Personal || role == models.RoleAdmin || slices.Contains(led, record.TeamID)
	}

	views, err := describe(r, records, canEdit)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(views)
}

func Show(r *web.Request) *web.Response {
	_, record, err := access.Automation(r, policies.ViewAutomation)
	if err != nil {
		return web.Fail(err)
	}

	return respond(r, record, web.JSON)
}

func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreAutomation]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	var record models.Automation
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		if err := mayAdd(ctx, &workspace, form.TeamID, form.Personal); err != nil {
			return err
		}

		trigger := normalize(form.Trigger)
		if err := automation.Check(ctx, &workspace, form.TeamID, user.ID, trigger, form.Steps); err != nil {
			return err
		}

		record = models.Automation{
			WorkspaceID: workspace.ID,
			TeamID:      form.TeamID,
			ActorID:     &user.ID,
			Personal:    form.Personal,
			Name:        strings.TrimSpace(form.Name),
			Enabled:     form.Enabled,
			TriggerType: trigger.Type,
			Trigger:     db.NewJSON(trigger),
			Steps:       db.NewJSON(form.Steps),
			NextRunAt:   nextRun(form.Enabled, trigger),
		}

		return model.Create(ctx, &record)
	})
	if err != nil {
		return web.Fail(err)
	}

	return respond(r, record, web.Created)
}

func Update(r *web.Request) *web.Response {
	workspace, record, err := access.Automation(r, policies.ManageAutomation)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateAutomation]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		// Read it again now that nothing else can change it.
		record, err = model.Related[models.Automation](&workspace, "automations").Find(ctx, record.ID)
		if err != nil {
			return err
		}
		if err := auth.Authorize(ctx, policies.ManageAutomation(&workspace, &record)); err != nil {
			return err
		}

		// Whoever changes an automation is who it acts as from then on.
		values := db.Values{"actor_id": user.ID}
		if name, ok := form.Name.Get(); ok {
			values["name"] = strings.TrimSpace(name)
		}
		teamID, personal := record.TeamID, record.Personal
		if value, ok := form.TeamID.Get(); ok {
			teamID = value
			values["team_id"] = value
		}
		if value, ok := form.Personal.Get(); ok {
			personal = value
			values["personal"] = value
		}
		// Moving it, or sharing it, adds it to a team that may not be the user's
		// to run.
		if teamID != record.TeamID || personal != record.Personal {
			if err := mayAdd(ctx, &workspace, teamID, personal); err != nil {
				return err
			}
		}

		enabled := record.Enabled
		if value, ok := form.Enabled.Get(); ok {
			enabled = value
			values["enabled"] = value
		}
		trigger := record.Trigger.V
		if value, ok := form.Trigger.Get(); ok {
			trigger = normalize(value)
			values["trigger_type"] = trigger.Type
			values["trigger"] = db.NewJSON(trigger)
		}
		steps := record.Steps.V
		if value, ok := form.Steps.Get(); ok {
			steps = value
			values["steps"] = db.NewJSON(steps)
		}
		if err := automation.Check(ctx, &workspace, teamID, user.ID, trigger, steps); err != nil {
			return err
		}
		values["next_run_at"] = nextRun(enabled, trigger)

		return model.Update(ctx, &record, values)
	})
	if db.IsNotFound(err) {
		return web.Abort(http.StatusNotFound)
	}
	if err != nil {
		return web.Fail(err)
	}

	return respond(r, record, web.JSON)
}

func Destroy(r *web.Request) *web.Response {
	workspace, record, err := access.Automation(r, policies.ManageAutomation)
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}
		record, err = model.Related[models.Automation](&workspace, "automations").Find(ctx, record.ID)
		if err != nil {
			return err
		}
		if err := auth.Authorize(ctx, policies.ManageAutomation(&workspace, &record)); err != nil {
			return err
		}

		return model.Delete(ctx, &record)
	})
	if db.IsNotFound(err) {
		return web.Abort(http.StatusNotFound)
	}
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// mayAdd checks that the user may give the team an automation, or have a
// personal one in it.
func mayAdd(ctx context.Context, workspace *models.Workspace, teamID uuid.UUID, personal bool) error {
	team, err := model.Related[models.Team](workspace, "teams").Find(ctx, teamID)
	if db.IsNotFound(err) {
		return web.Errorf(http.StatusBadRequest, "Invalid team")
	}
	if err != nil {
		return err
	}

	return auth.Authorize(ctx, policies.AddAutomation(workspace, &team, personal))
}

// normalize keeps only what the trigger's type uses.
func normalize(trigger models.Trigger) models.Trigger {
	kept := models.Trigger{Type: trigger.Type}
	switch trigger.Type {
	case models.TriggerIssueUpdated:
		kept.Fields = slices.Compact(slices.Sorted(slices.Values(trigger.Fields)))
	case models.TriggerSchedule:
		kept.Frequency, kept.Interval = trigger.Frequency, trigger.Interval
		if trigger.StartAt != nil {
			start := trigger.StartAt.UTC().Truncate(time.Minute)
			kept.StartAt = &start
		}
	}

	return kept
}

func nextRun(enabled bool, trigger models.Trigger) *time.Time {
	if !enabled {
		return nil
	}

	return trigger.NextRun(time.Now().UTC())
}

func respond(r *web.Request, record models.Automation, with func(any) *web.Response) *web.Response {
	workspace := models.Workspace{ID: record.WorkspaceID}
	editable, err := auth.Can(r, policies.ManageAutomation(&workspace, &record))
	if err != nil {
		return web.Fail(err)
	}

	views, err := describe(r, []models.Automation{record}, func(models.Automation) bool { return editable })
	if err != nil {
		return web.Fail(err)
	}

	return with(views[0])
}

func describe(ctx context.Context, records []models.Automation, canEdit func(models.Automation) bool) ([]view, error) {
	views := make([]view, len(records))
	if len(records) == 0 {
		return views, nil
	}

	ids := make([]uuid.UUID, len(records))
	actors := make([]*uuid.UUID, len(records))
	for i, record := range records {
		ids[i], actors[i] = record.ID, record.ActorID
	}

	authorOf, err := models.Authors(ctx, actors)
	if err != nil {
		return nil, err
	}

	runs, err := db.Select[lastRun](ctx, `select distinct on (automation_id) automation_id, id, status, started_at
		from automation_runs
		where automation_id in (?)
		order by automation_id, started_at desc, id desc`, db.In(ids))
	if err != nil {
		return nil, err
	}
	last := map[uuid.UUID]*lastRun{}
	for _, run := range runs {
		last[run.AutomationID] = &run
	}

	for i, record := range records {
		views[i] = view{Automation: record, CanEdit: canEdit(record), LastRun: last[record.ID]}
		if record.ActorID != nil {
			actor := authorOf(record.ActorID)
			views[i].Actor = &actor
		}
	}

	return views, nil
}
