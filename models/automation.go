package models

import (
	"context"
	"fmt"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"

	"app/events"
)

// TriggerType is what starts an automation. The values are the client's.
type TriggerType string

const (
	TriggerIssueCreated    TriggerType = "issue.created"
	TriggerIssueUpdated    TriggerType = "issue.updated"
	TriggerCommentCreated  TriggerType = "comment.created"
	TriggerSprintPlanned   TriggerType = "sprint.planned"
	TriggerSprintStarted   TriggerType = "sprint.started"
	TriggerSprintCompleted TriggerType = "sprint.completed"
	TriggerSchedule        TriggerType = "schedule"
)

// What a run acts on: the issue or the sprint that set it off, or nothing, for
// a schedule.
const (
	OnIssue   = "issue"
	OnSprint  = "sprint"
	OnNothing = ""
)

// RunsOn says what the trigger's runs act on.
func (t TriggerType) RunsOn() string {
	switch t {
	case TriggerIssueCreated, TriggerIssueUpdated, TriggerCommentCreated:
		return OnIssue
	case TriggerSprintPlanned, TriggerSprintStarted, TriggerSprintCompleted:
		return OnSprint
	}

	return OnNothing
}

// sprintStages are the triggers a sprint sets off by entering each stage. A
// draft is its creator's alone, so it sets off nothing.
var sprintStages = map[SprintStatusType]TriggerType{
	SprintPlanning: TriggerSprintPlanned,
	SprintActive:   TriggerSprintStarted,
	SprintDone:     TriggerSprintCompleted,
}

// Trigger is when an automation runs. Fields narrows an update to changes of
// those fields (any change when it is empty); the rest is a schedule's.
type Trigger struct {
	Type      TriggerType `json:"type"`
	Fields    []string    `json:"fields,omitempty"`
	Frequency string      `json:"frequency,omitempty"`
	Interval  int         `json:"interval,omitempty"`
	StartAt   *time.Time  `json:"startAt,omitempty"`
}

// StepKind is a condition, or one of the actions an automation may take.
type StepKind string

const (
	StepCondition   StepKind = "condition"
	StepSetStatus   StepKind = "setStatus"
	StepSetPriority StepKind = "setPriority"
	StepAssign      StepKind = "assign"
	StepAddTags     StepKind = "addTags"
	StepRemoveTags  StepKind = "removeTags"
	StepSetDueDate  StepKind = "setDueDate"
	StepComment     StepKind = "comment"
	StepCreateIssue StepKind = "createIssue"

	StepMoveToSprint   StepKind = "moveToSprint"
	StepMoveUnfinished StepKind = "moveUnfinished"
	StepCreateSprint   StepKind = "createSprint"
)

// Which sprint a step puts issues in.
const (
	SprintToActive  = "active"
	SprintToNext    = "next"
	SprintToChosen  = "chosen"
	SprintToTrigger = "trigger"
	SprintToNone    = "none"
)

// Who an assign step gives the issue to.
const (
	AssignUser        = "user"
	AssignCreator     = "creator"
	AssignTriggeredBy = "triggeredBy"
	AssignNobody      = "nobody"
)

// Rule is one test of a condition, like "priority is Urgent". Value is an ID or
// text, and nil for the tests that take none.
type Rule struct {
	Field    string  `json:"field"`
	Operator string  `json:"operator"`
	Value    *string `json:"value"`
}

// Step is a condition, with the steps taken when it holds (Yes) and when it
// doesn't (No), or an action, which uses the fields its kind needs.
type Step struct {
	ID   string   `json:"id"`
	Kind StepKind `json:"kind"`

	Match string `json:"match,omitempty"`
	Rules []Rule `json:"rules,omitempty"`
	Yes   []Step `json:"yes,omitempty"`
	No    []Step `json:"no,omitempty"`

	StatusID        *uuid.UUID  `json:"statusId,omitempty"`
	PriorityLevelID *uuid.UUID  `json:"priorityLevelId,omitempty"`
	AssignTo        string      `json:"assignTo,omitempty"`
	UserID          *uuid.UUID  `json:"userId,omitempty"`
	TagIDs          []uuid.UUID `json:"tagIds,omitempty"`
	Days            *int        `json:"days,omitempty"`
	Text            string      `json:"text,omitempty"`
	Title           string      `json:"title,omitempty"`
	SubIssue        bool        `json:"subIssue,omitempty"`

	// SprintTo is one of the SprintTo values, and SprintID the sprint chosen.
	SprintTo       string     `json:"sprintTo,omitempty"`
	SprintID       *uuid.UUID `json:"sprintId,omitempty"`
	SprintStatusID *uuid.UUID `json:"sprintStatusId,omitempty"`
	// StartIn and Length are a new sprint's days from the run to its start, and
	// from its start to its end.
	StartIn *int `json:"startIn,omitempty"`
	Length  *int `json:"length,omitempty"`
}

type Automation struct {
	ID          uuid.UUID `json:"id"`
	WorkspaceID uuid.UUID `json:"workspaceId"`
	TeamID      uuid.UUID `json:"teamId"`
	// ActorID is who the automation acts as: whoever saved it last.
	ActorID *uuid.UUID `json:"actorId"`
	// Personal makes it the actor's alone. Only they may see or save it, so they
	// stay who it acts as.
	Personal    bool             `json:"personal"`
	Name        string           `json:"name"`
	Enabled     bool             `json:"enabled"`
	TriggerType TriggerType      `json:"-"`
	Trigger     db.JSON[Trigger] `json:"trigger"`
	Steps       db.JSON[[]Step]  `json:"steps"`
	NextRunAt   *time.Time       `json:"nextRunAt"`
	CreatedAt   time.Time        `json:"createdAt"`
	UpdatedAt   time.Time        `json:"updatedAt"`
}

// IsVisibleTo says of one automation what AutomationsFor says of many.
func (a *Automation) IsVisibleTo(user *User) bool {
	return !a.Personal || a.ActorID != nil && *a.ActorID == user.ID
}

// AutomationsFor leaves out the personal automations of everyone but the users.
func AutomationsFor(userIDs ...uuid.UUID) func(*model.Builder[Automation]) *model.Builder[Automation] {
	return func(query *model.Builder[Automation]) *model.Builder[Automation] {
		return query.WhereGroup(func(q *model.Builder[Automation]) *model.Builder[Automation] {
			return q.WhereEq("personal", false).OrWhereGroup(func(q *model.Builder[Automation]) *model.Builder[Automation] {
				return q.WhereIn("actor_id", userIDs)
			})
		})
	}
}

// WaitingAutomations are the team's that something the actor did sets off. A
// personal one only hears of what its owner did, and of the issues assigned to
// them, so that nobody's issues change for a reason they can't find.
func WaitingAutomations(teamID uuid.UUID, trigger TriggerType, actorID uuid.UUID, assigneeID *uuid.UUID) *model.Builder[Automation] {
	owners := []uuid.UUID{actorID}
	if assigneeID != nil {
		owners = append(owners, *assigneeID)
	}

	return model.Query[Automation]().
		WhereEq("team_id", teamID).
		WhereEq("trigger_type", trigger).
		WhereEq("enabled", true).
		Scope(AutomationsFor(owners...))
}

// StopAutomationsOf turns off the user's personal automations in the teams they
// can't see any more, where they couldn't do it themselves. Call it after what
// took the teams from them, with the workspace locked.
func (w *Workspace) StopAutomationsOf(ctx context.Context, userID uuid.UUID) error {
	role, err := w.RoleOf(ctx, userID)
	if err != nil || role == RoleAdmin {
		return err
	}

	_, err = db.Table("automations").
		WhereEq("workspace_id", w.ID).
		WhereEq("actor_id", userID).
		WhereEq("personal", true).
		WhereNotIn("team_id", db.Table("team_user").WhereEq("user_id", userID).Select("team_id")).
		Update(ctx, db.Values{"enabled": false, "next_run_at": nil})

	return err
}

type RunSource string

const (
	RunFromEvent    RunSource = "event"
	RunFromSchedule RunSource = "schedule"
	RunFromTest     RunSource = "test"
)

type RunStatus string

const (
	RunSucceeded RunStatus = "succeeded"
	RunFailed    RunStatus = "failed"
	// RunSkipped is a run that never started: its issue or sprint was gone, or
	// had moved to another team.
	RunSkipped RunStatus = "skipped"
)

// StepResult is what became of one step of a run. A condition says which way it
// went in Branch.
type StepResult struct {
	StepID     string    `json:"stepId"`
	Status     RunStatus `json:"status"`
	Branch     string    `json:"branch,omitempty"`
	Message    string    `json:"message,omitempty"`
	DurationMs int64     `json:"durationMs"`
}

// AutomationRun keeps the trigger and the steps as they were, so a run reads
// the same after the automation changes.
type AutomationRun struct {
	ID           uuid.UUID             `json:"id"`
	AutomationID uuid.UUID             `json:"automationId"`
	IssueID      *uuid.UUID            `json:"issueId"`
	SprintID     *uuid.UUID            `json:"sprintId"`
	Source       RunSource             `json:"source"`
	Status       RunStatus             `json:"status"`
	Error        string                `json:"error"`
	Trigger      db.JSON[Trigger]      `json:"trigger"`
	Steps        db.JSON[[]Step]       `json:"steps"`
	Results      db.JSON[[]StepResult] `json:"results"`
	StartedAt    time.Time             `json:"startedAt"`
	FinishedAt   time.Time             `json:"finishedAt"`
	CreatedAt    time.Time             `json:"createdAt"`
	UpdatedAt    time.Time             `json:"updatedAt"`
}

// RunHistory is how long runs are kept.
const RunHistory = 28 * 24 * time.Hour

// NextRun is the first time after now that the schedule comes round, or nil for
// an automation that doesn't run on one.
func (t Trigger) NextRun(now time.Time) *time.Time {
	if t.Type != TriggerSchedule || t.StartAt == nil || t.Interval < 1 {
		return nil
	}

	next := t.StartAt.UTC()
	if next.After(now) {
		return &next
	}

	step := func(at time.Time, times int) time.Time {
		n := t.Interval * times
		switch t.Frequency {
		case "hour":
			return at.Add(time.Duration(n) * time.Hour)
		case "week":
			return at.AddDate(0, 0, 7*n)
		case "month":
			return at.AddDate(0, n, 0)
		}

		return at.AddDate(0, 0, n)
	}

	// Jump most of the way at once for an old start, then walk the rest.
	if t.Frequency == "hour" {
		period := time.Duration(t.Interval) * time.Hour
		next = next.Add(now.Sub(next) / period * period)
	}
	for !next.After(now) {
		next = step(next, 1)
	}

	return &next
}

type automationKey struct{}

// WithAutomation marks what is done with the context as the automation's.
func WithAutomation(ctx context.Context, automation *Automation) context.Context {
	return context.WithValue(ctx, automationKey{}, automation)
}

// RunningAutomation is the automation whose work this is, if any.
func RunningAutomation(ctx context.Context) (*Automation, bool) {
	automation, ok := ctx.Value(automationKey{}).(*Automation)

	return automation, ok
}

// automated says which automation did it, when one did. The name of a personal
// one is its owner's alone to read.
func automated(ctx context.Context, message string) string {
	automation, ok := RunningAutomation(ctx)
	switch {
	case !ok:
		return message
	case automation.Personal:
		return message + " (personal automation)"
	}

	return fmt.Sprintf("%s (automation %q)", message, automation.Name)
}

// activityFields names the changes an update trigger may wait for.
var activityFields = map[ActivityField]string{
	ActivityTitle:       "title",
	ActivityDescription: "description",
	ActivityStatus:      "status",
	ActivityAssignee:    "assignee",
	ActivityPriority:    "priority",
	ActivityStartDate:   "startDate",
	ActivityDueDate:     "dueDate",
	ActivityProject:     "project",
	ActivitySprint:      "sprint",
	ActivityTags:        "tags",
}

// TriggerFields are the names an update trigger may wait for.
func TriggerFields() map[string]bool {
	names := map[string]bool{}
	for _, name := range activityFields {
		names[name] = true
	}

	return names
}

// Triggered tells the issue's team's automations what the actor did. What an
// automation does starts no others, so one can't set off another without end.
// Call it inside the transaction that made the change.
func (i *Issue) Triggered(ctx context.Context, actor *User, trigger TriggerType, commentID *uuid.UUID, changes ...Change) error {
	if _, automated := RunningAutomation(ctx); automated {
		return nil
	}

	var fields []string
	for _, change := range changes {
		if name, ok := activityFields[change.Field]; ok {
			fields = append(fields, name)
		}
	}
	if trigger == TriggerIssueUpdated && len(fields) == 0 {
		return nil
	}

	waiting, err := WaitingAutomations(i.TeamID, trigger, actor.ID, i.AssigneeID).Exists(ctx)
	if err != nil || !waiting {
		return err
	}

	return event.Dispatch(ctx, events.IssueTriggered{
		WorkspaceID: i.WorkspaceID,
		IssueID:     i.ID,
		ActorID:     actor.ID,
		Trigger:     string(trigger),
		Fields:      fields,
		CommentID:   commentID,
	})
}

// EnteredStage tells the team's automations that the sprint moved into a stage.
// What an automation does starts no others. Call it inside the transaction
// that made the change.
func (s *Sprint) EnteredStage(ctx context.Context, actor *User, stage SprintStatusType) error {
	trigger, ok := sprintStages[stage]
	if !ok {
		return nil
	}
	if _, automated := RunningAutomation(ctx); automated {
		return nil
	}

	waiting, err := WaitingAutomations(s.TeamID, trigger, actor.ID, nil).Exists(ctx)
	if err != nil || !waiting {
		return err
	}

	return event.Dispatch(ctx, events.SprintTriggered{
		WorkspaceID: s.WorkspaceID,
		SprintID:    s.ID,
		ActorID:     actor.ID,
		Trigger:     string(trigger),
	})
}
