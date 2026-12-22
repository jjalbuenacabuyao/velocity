package automation

import (
	"slices"
	"strings"
	"time"
	"uuid"

	"app/models"
)

// The tests a rule may make of each field. Those in noValue take no value.
var operators = map[string][]string{
	"status":      {"is", "isNot"},
	"priority":    {"is", "isNot", "isEmpty", "isNotEmpty"},
	"assignee":    {"is", "isNot", "isEmpty", "isNotEmpty"},
	"tags":        {"contains", "notContains", "isEmpty", "isNotEmpty"},
	"title":       {"contains", "notContains"},
	"project":     {"isEmpty", "isNotEmpty"},
	"sprint":      {"isEmpty", "isNotEmpty"},
	"dueDate":     {"isEmpty", "isNotEmpty", "isOverdue"},
	"comment":     {"contains", "notContains"},
	"triggeredBy": {"is", "isNot"},
	"sprintTitle": {"contains", "notContains"},
}

// sprintRules are the fields a sprint's automation may test. An issue's may
// test all the others.
var sprintRules = map[string]bool{"sprintTitle": true, "triggeredBy": true}

var noValue = map[string]bool{"isEmpty": true, "isNotEmpty": true, "isOverdue": true}

// holds says whether the condition's rules hold of the issue or the sprint as
// it is now:
// all of them, or any of them when it matches "any".
func (r *runner) holds(step models.Step) bool {
	if len(step.Rules) == 0 {
		return true
	}

	test := func(rule models.Rule) bool { return r.test(rule) }
	if step.Match == "any" {
		return slices.ContainsFunc(step.Rules, test)
	}

	return !slices.ContainsFunc(step.Rules, func(rule models.Rule) bool { return !test(rule) })
}

func (r *runner) test(rule models.Rule) bool {
	value := ""
	if rule.Value != nil {
		value = *rule.Value
	}
	if rule.Field == "sprintTitle" {
		return r.sprint != nil && compareText(rule.Operator, r.sprint.Title, value)
	}
	if rule.Field == "triggeredBy" {
		var id *uuid.UUID
		if r.triggeredBy != nil {
			id = &r.triggeredBy.ID
		}

		return compareID(rule.Operator, id, value)
	}
	issue := r.issue
	if issue == nil {
		return false
	}

	switch rule.Field {
	case "status":
		return compareID(rule.Operator, &issue.StatusID, value)
	case "priority":
		return compareID(rule.Operator, issue.PriorityLevelID, value)
	case "assignee":
		return compareID(rule.Operator, issue.AssigneeID, value)
	case "tags":
		switch rule.Operator {
		case "isEmpty":
			return len(r.tagIDs) == 0
		case "isNotEmpty":
			return len(r.tagIDs) > 0
		}
		has := slices.ContainsFunc(r.tagIDs, func(id uuid.UUID) bool { return id.String() == value })

		return has == (rule.Operator == "contains")
	case "title":
		return compareText(rule.Operator, issue.Title, value)
	case "comment":
		return compareText(rule.Operator, r.comment, value)
	case "project":
		return (issue.ProjectID == nil) == (rule.Operator == "isEmpty")
	case "sprint":
		return (issue.SprintID == nil) == (rule.Operator == "isEmpty")
	case "dueDate":
		switch rule.Operator {
		case "isEmpty":
			return issue.DueDate == nil
		case "isNotEmpty":
			return issue.DueDate != nil
		}
		today := time.Now().UTC().Truncate(24 * time.Hour)

		return issue.DueDate != nil && issue.DueDate.Before(today)
	}

	return false
}

func compareID(operator string, id *uuid.UUID, value string) bool {
	switch operator {
	case "isEmpty":
		return id == nil
	case "isNotEmpty":
		return id != nil
	}
	same := id != nil && id.String() == value

	return same == (operator == "is")
}

func compareText(operator, text, value string) bool {
	found := strings.Contains(strings.ToLower(text), strings.ToLower(strings.TrimSpace(value)))

	return found == (operator == "contains")
}
