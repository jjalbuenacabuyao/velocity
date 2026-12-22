package automation

import (
	"context"
	"net/http"
	"slices"
	"strings"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/web"

	"app/models"
)

const (
	maxSteps    = 50
	maxDepth    = 5
	maxRules    = 10
	maxText     = 5000
	maxTags     = 20
	maxInterval = 1000
	maxDays     = 3650
	maxLength   = 365
)

var frequencies = []string{"hour", "day", "week", "month"}

var assignees = []string{models.AssignUser, models.AssignCreator, models.AssignTriggeredBy, models.AssignNobody}

// stepsOn are what each step needs to act on. A step not listed, which creates
// something, acts on anything.
var stepsOn = map[models.StepKind][]string{
	models.StepCondition:      {models.OnIssue, models.OnSprint},
	models.StepSetStatus:      {models.OnIssue},
	models.StepSetPriority:    {models.OnIssue},
	models.StepAssign:         {models.OnIssue},
	models.StepAddTags:        {models.OnIssue},
	models.StepRemoveTags:     {models.OnIssue},
	models.StepSetDueDate:     {models.OnIssue},
	models.StepMoveToSprint:   {models.OnIssue},
	models.StepComment:        {models.OnIssue, models.OnSprint},
	models.StepMoveUnfinished: {models.OnSprint},
}

// moveTargets are where a step may move issues to.
var moveTargets = []string{models.SprintToActive, models.SprintToNext, models.SprintToChosen, models.SprintToNone}

// Check refuses a trigger and steps that couldn't run, naming what is wrong.
// What the steps name has to be the workspace's, and a sprint the team's and
// one the user may see.
func Check(ctx context.Context, workspace *models.Workspace, teamID, userID uuid.UUID, trigger models.Trigger, steps []models.Step) error {
	c := checker{
		ctx:       ctx,
		workspace: workspace,
		teamID:    teamID,
		userID:    userID,
		trigger:   trigger,
		ids:       map[string]bool{},
		refs:      map[string][]uuid.UUID{},
	}
	if err := c.checkTrigger(); err != nil {
		return err
	}
	if len(steps) == 0 {
		return refuse("Add at least one step.")
	}
	if err := c.checkSteps(steps, 1); err != nil {
		return err
	}

	return c.checkRefs()
}

type checker struct {
	ctx       context.Context
	workspace *models.Workspace
	teamID    uuid.UUID
	userID    uuid.UUID
	trigger   models.Trigger
	ids       map[string]bool
	count     int
	refs      map[string][]uuid.UUID
}

func refuse(format string, args ...any) error {
	return web.Errorf(http.StatusUnprocessableEntity, format, args...)
}

func (c *checker) runsOn() string {
	return c.trigger.Type.RunsOn()
}

func (c *checker) checkTrigger() error {
	t := c.trigger
	switch t.Type {
	case models.TriggerIssueCreated, models.TriggerCommentCreated,
		models.TriggerSprintPlanned, models.TriggerSprintStarted, models.TriggerSprintCompleted:
	case models.TriggerIssueUpdated:
		known := models.TriggerFields()
		for _, field := range t.Fields {
			if !known[field] {
				return refuse("The trigger can't wait for changes to %q.", field)
			}
		}
	case models.TriggerSchedule:
		if !slices.Contains(frequencies, t.Frequency) {
			return refuse("Choose how often the automation runs.")
		}
		if t.Interval < 1 || t.Interval > maxInterval {
			return refuse("The schedule's interval must be between 1 and %d.", maxInterval)
		}
		if t.StartAt == nil {
			return refuse("Choose when the schedule starts.")
		}
	default:
		return refuse("Choose a trigger.")
	}

	return nil
}

func (c *checker) checkSteps(steps []models.Step, depth int) error {
	if depth > maxDepth {
		return refuse("Conditions can be nested %d deep at most.", maxDepth)
	}

	for _, step := range steps {
		c.count++
		if c.count > maxSteps {
			return refuse("An automation can have %d steps at most.", maxSteps)
		}
		if step.ID == "" || len(step.ID) > 64 || c.ids[step.ID] {
			return refuse("Every step needs an ID of its own.")
		}
		c.ids[step.ID] = true

		if err := c.checkStep(step); err != nil {
			return err
		}
		if step.Kind != models.StepCondition && (len(step.Yes) > 0 || len(step.No) > 0) {
			return refuse("Only a condition has branches.")
		}
		if err := c.checkSteps(step.Yes, depth+1); err != nil {
			return err
		}
		if err := c.checkSteps(step.No, depth+1); err != nil {
			return err
		}
	}

	return nil
}

func (c *checker) ref(table string, id *uuid.UUID) {
	if id != nil {
		c.refs[table] = append(c.refs[table], *id)
	}
}

func (c *checker) checkText(text, what string) error {
	if len(text) > maxText {
		return refuse("The %s is too long.", what)
	}
	for _, match := range tokenPattern.FindAllStringSubmatch(text, -1) {
		needs, known := Tokens[match[1]]
		if !known {
			return refuse("The %s holds %s, which isn't dynamic content.", what, match[0])
		}
		if !tokenFits(needs, c.trigger.Type) {
			return refuse("This automation's trigger has nothing to fill %s with.", match[0])
		}
	}

	return nil
}

// checkSprintTo checks where a step puts issues: one of the targets, and the
// sprint it names when it is a chosen one.
func (c *checker) checkSprintTo(step models.Step, targets []string) error {
	if !slices.Contains(targets, step.SprintTo) {
		return refuse("Choose which sprint the step uses.")
	}
	if step.SprintTo == models.SprintToChosen {
		if step.SprintID == nil {
			return refuse("Choose the sprint.")
		}
		c.ref("sprints", step.SprintID)
	}

	return nil
}

func (c *checker) checkStep(step models.Step) error {
	if on, limited := stepsOn[step.Kind]; limited && !slices.Contains(on, c.runsOn()) {
		switch c.runsOn() {
		case models.OnNothing:
			return refuse("A scheduled automation can only create issues and sprints.")
		case models.OnSprint:
			return refuse("A sprint's automation has no issue to change.")
		}

		return refuse("Only a sprint's automation has unfinished issues to move.")
	}

	switch step.Kind {
	case models.StepCondition:
		if step.Match != "all" && step.Match != "any" {
			return refuse("Say whether a condition needs all of its rules or any.")
		}
		if len(step.Rules) == 0 || len(step.Rules) > maxRules {
			return refuse("A condition needs between 1 and %d rules.", maxRules)
		}
		for _, rule := range step.Rules {
			if err := c.checkRule(rule); err != nil {
				return err
			}
		}

	case models.StepSetStatus:
		if step.StatusID == nil {
			return refuse("Choose the status to set.")
		}
		c.ref("statuses", step.StatusID)

	case models.StepSetPriority:
		c.ref("priority_levels", step.PriorityLevelID)

	case models.StepAssign:
		if !slices.Contains(assignees, step.AssignTo) {
			return refuse("Choose whom to assign the issue to.")
		}
		if step.AssignTo == models.AssignUser {
			if step.UserID == nil {
				return refuse("Choose the person to assign the issue to.")
			}
			c.ref("members", step.UserID)
		}

	case models.StepAddTags, models.StepRemoveTags:
		if len(step.TagIDs) == 0 || len(step.TagIDs) > maxTags {
			return refuse("Choose between 1 and %d tags.", maxTags)
		}
		for _, id := range step.TagIDs {
			c.ref("tags", &id)
		}

	case models.StepSetDueDate:
		if step.Days != nil && (*step.Days < 0 || *step.Days > maxDays) {
			return refuse("The due date must be between 0 and %d days away.", maxDays)
		}

	case models.StepMoveToSprint, models.StepMoveUnfinished:
		return c.checkSprintTo(step, moveTargets)

	case models.StepComment:
		if strings.TrimSpace(step.Text) == "" {
			return refuse("Write the comment to add.")
		}

		return c.checkText(step.Text, "comment")

	case models.StepCreateIssue:
		if strings.TrimSpace(step.Title) == "" {
			return refuse("Give the new issue a title.")
		}
		if step.StatusID == nil {
			return refuse("Choose the new issue's status.")
		}
		if len(step.TagIDs) > maxTags {
			return refuse("Choose %d tags at most.", maxTags)
		}
		if step.SubIssue && c.runsOn() != models.OnIssue {
			return refuse("Only an issue's automation has an issue to put the new one under.")
		}
		if step.SprintTo != "" {
			targets := []string{models.SprintToActive, models.SprintToNext, models.SprintToChosen}
			if c.runsOn() == models.OnSprint {
				targets = append(targets, models.SprintToTrigger)
			}
			if err := c.checkSprintTo(step, targets); err != nil {
				return err
			}
		}
		c.ref("statuses", step.StatusID)
		c.ref("priority_levels", step.PriorityLevelID)
		c.ref("members", step.UserID)
		for _, id := range step.TagIDs {
			c.ref("tags", &id)
		}
		if err := c.checkText(step.Title, "title"); err != nil {
			return err
		}

		return c.checkText(step.Text, "description")

	case models.StepCreateSprint:
		if strings.TrimSpace(step.Title) == "" {
			return refuse("Give the new sprint a title.")
		}
		if step.StartIn != nil && (*step.StartIn < 0 || *step.StartIn > maxDays) {
			return refuse("The sprint must start between 0 and %d days after the run.", maxDays)
		}
		if step.Length != nil && (*step.Length < 1 || *step.Length > maxLength) {
			return refuse("A sprint lasts between 1 and %d days.", maxLength)
		}
		c.ref("sprint_statuses", step.SprintStatusID)
		if err := c.checkText(step.Title, "title"); err != nil {
			return err
		}

		return c.checkText(step.Text, "description")

	default:
		return refuse("Choose what the step does.")
	}

	return nil
}

func (c *checker) checkRule(rule models.Rule) error {
	allowed, known := operators[rule.Field]
	if !known {
		return refuse("A rule tests something conditions can't.")
	}
	if !slices.Contains(allowed, rule.Operator) {
		return refuse("A rule tests %s in a way it can't be.", rule.Field)
	}
	if c.runsOn() == models.OnSprint && !sprintRules[rule.Field] {
		return refuse("A sprint's automation has no issue to test.")
	}
	if c.runsOn() == models.OnIssue && rule.Field == "sprintTitle" {
		return refuse("Only a sprint's automation has a sprint to test.")
	}
	if rule.Field == "comment" && c.trigger.Type != models.TriggerCommentCreated {
		return refuse("Only a comment's automation can test the comment.")
	}
	if noValue[rule.Operator] {
		return nil
	}
	if rule.Value == nil || strings.TrimSpace(*rule.Value) == "" {
		return refuse("Every rule needs a value to test against.")
	}
	if len(*rule.Value) > 255 {
		return refuse("A rule's value is too long.")
	}

	table := map[string]string{
		"status":      "statuses",
		"priority":    "priority_levels",
		"assignee":    "members",
		"triggeredBy": "members",
		"tags":        "tags",
	}[rule.Field]
	if table == "" {
		return nil
	}
	id, err := uuid.Parse(*rule.Value)
	if err != nil {
		return refuse("A rule names something that doesn't exist.")
	}
	c.ref(table, &id)

	return nil
}

// checkRefs finds everything the steps name in the workspace.
func (c *checker) checkRefs() error {
	for table, ids := range c.refs {
		slices.SortFunc(ids, func(a, b uuid.UUID) int { return strings.Compare(a.String(), b.String()) })
		ids = slices.Compact(ids)

		query := db.Table(table).WhereEq("workspace_id", c.workspace.ID).WhereIn("id", ids)
		column := "id"
		switch table {
		case "members":
			query = db.Table("workspace_user").WhereEq("workspace_id", c.workspace.ID).WhereIn("user_id", ids)
			column = "user_id"
		case "sprints":
			query = query.WhereEq("team_id", c.teamID).WhereRaw(models.SprintNotHidden, c.userID, models.SprintDraft)
		}
		found, err := query.CountDistinct(c.ctx, column)
		if err != nil {
			return err
		}
		if found != len(ids) {
			return refuse("%s", missing[table])
		}
	}

	return nil
}

var missing = map[string]string{
	"statuses":        "A step names a status that no longer exists.",
	"priority_levels": "A step names a priority that no longer exists.",
	"tags":            "A step names a tag that no longer exists.",
	"members":         "A step names someone who isn't in the workspace.",
	"sprints":         "A step names a sprint that no longer exists or isn't the team's.",
	"sprint_statuses": "A step names a sprint status that no longer exists.",
}
