package helpers

import (
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

const activityDateFormat = "Jan 2, 2006"

type IssueActivityContext struct {
	TitlePresent bool
	NewTitle     string

	DescriptionPresent bool
	NewDescription     string

	StatusPresent bool
	NewStatus     domain.Status

	TeamPresent bool
	NewTeam     domain.Team

	AssigneePresent bool
	NewAssigneeID   *uuid.UUID
	NewAssignee     *domain.User

	PriorityLevelPresent bool
	NewPriorityLevelID   *uuid.UUID
	NewPriorityLevel     *domain.PriorityLevel

	ProjectPresent bool
	NewProjectID   *uuid.UUID
	NewProject     *domain.Project

	SprintPresent bool
	NewSprintID   *uuid.UUID
	NewSprint     *domain.Sprint

	StartDatePresent bool
	NewStartDate     *time.Time

	DueDatePresent bool
	NewDueDate     *time.Time

	AddedTags   []domain.Tag
	RemovedTags []domain.Tag
}

func BuildIssueActivities(oldIssue domain.Issue, ctx IssueActivityContext, createdByID uuid.UUID) []domain.Activity {
	var activities []domain.Activity

	add := func(field domain.ActivityField, message string) {
		a := domain.Activity{
			Message:       message,
			ActivityField: field,
			IssueID:       oldIssue.ID,
		}
		a.CreatedByID = createdByID
		activities = append(activities, a)
	}

	if ctx.TitlePresent && ctx.NewTitle != oldIssue.Title {
		add(domain.ActivityFieldTitle, fmt.Sprintf("changed title to %q", ctx.NewTitle))
	}

	if ctx.DescriptionPresent && ctx.NewDescription != oldIssue.Description {
		add(domain.ActivityFieldDescription, "updated description")
	}

	if ctx.StatusPresent && ctx.NewStatus.ID != oldIssue.StatusID {
		add(domain.ActivityFieldStatus, fmt.Sprintf("changed status to %s", ctx.NewStatus.Name))
	}

	if ctx.TeamPresent && ctx.NewTeam.ID != oldIssue.TeamID {
		add(domain.ActivityFieldTeam, fmt.Sprintf("moved to team %q", ctx.NewTeam.Name))
	}

	if ctx.AssigneePresent && !uuidPtrEqual(oldIssue.AssigneeID, ctx.NewAssigneeID) {
		switch {
		case ctx.NewAssigneeID == nil:
			add(domain.ActivityFieldAssignee, "removed assignee")
		case oldIssue.AssigneeID == nil:
			add(domain.ActivityFieldAssignee, fmt.Sprintf("assigned to %s", fullName(ctx.NewAssignee)))
		default:
			add(domain.ActivityFieldAssignee, fmt.Sprintf("changed assignee to %s", fullName(ctx.NewAssignee)))
		}
	}

	if ctx.PriorityLevelPresent && !uuidPtrEqual(oldIssue.PriorityLevelID, ctx.NewPriorityLevelID) {
		switch ctx.NewPriorityLevelID {
		case nil:
			add(domain.ActivityFieldPriorityLevel, "removed priority")
		default:
			add(domain.ActivityFieldPriorityLevel, fmt.Sprintf("changed priority to %s", ctx.NewPriorityLevel.Name))
		}
	}

	if ctx.ProjectPresent && !uuidPtrEqual(oldIssue.ProjectID, ctx.NewProjectID) {
		switch ctx.NewProjectID {
		case nil:
			add(domain.ActivityFieldProject, "removed from project")
		default:
			add(domain.ActivityFieldProject, fmt.Sprintf("moved to project %q", ctx.NewProject.Name))
		}
	}

	if ctx.SprintPresent && !uuidPtrEqual(oldIssue.SprintID, ctx.NewSprintID) {
		switch ctx.NewSprintID {
		case nil:
			add(domain.ActivityFieldSprint, "removed from sprint")
		default:
			add(domain.ActivityFieldSprint, fmt.Sprintf("added to sprint %q", ctx.NewSprint.Title))
		}
	}

	if ctx.StartDatePresent && !timePtrEqual(oldIssue.StartDate, ctx.NewStartDate) {
		switch ctx.NewStartDate {
		case nil:
			add(domain.ActivityFieldStartDate, "removed start date")
		default:
			add(domain.ActivityFieldStartDate, fmt.Sprintf("set start date to %s", ctx.NewStartDate.Format(activityDateFormat)))
		}
	}

	if ctx.DueDatePresent && !timePtrEqual(oldIssue.DueDate, ctx.NewDueDate) {
		switch ctx.NewDueDate {
		case nil:
			add(domain.ActivityFieldDueDate, "removed due date")
		default:
			add(domain.ActivityFieldDueDate, fmt.Sprintf("set due date to %s", ctx.NewDueDate.Format(activityDateFormat)))
		}
	}

	var tagClauses []string
	if len(ctx.AddedTags) > 0 {
		tagClauses = append(tagClauses, "added "+tagListClause(ctx.AddedTags))
	}
	if len(ctx.RemovedTags) > 0 {
		tagClauses = append(tagClauses, "removed "+tagListClause(ctx.RemovedTags))
	}
	if len(tagClauses) > 0 {
		add(domain.ActivityFieldTags, strings.Join(tagClauses, " and "))
	}

	return activities
}

// tagListClause formats a set of tags changed in the same update as a single
// clause, e.g. `tag bug` or `tags bug, urgent`, so a multi-tag edit produces
// one activity entry instead of one per tag.
func tagListClause(tags []domain.Tag) string {
	names := make([]string, len(tags))
	for i, t := range tags {
		names[i] = t.Name
	}

	if len(names) == 1 {
		return fmt.Sprintf("tag %s", names[0])
	}

	return fmt.Sprintf("tags %s", strings.Join(names, ", "))
}

func uuidPtrEqual(a, b *uuid.UUID) bool {
	if a == nil || b == nil {
		return a == b
	}
	return *a == *b
}

func timePtrEqual(a, b *time.Time) bool {
	if a == nil || b == nil {
		return a == b
	}
	return a.Equal(*b)
}

func fullName(u *domain.User) string {
	return fmt.Sprintf("%s %s", u.FirstName, u.LastName)
}
