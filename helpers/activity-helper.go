package helpers

import (
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/models"
)

const activityDateFormat = "Jan 2, 2006"

// IssueActivityContext carries the fields that were present in an UpdateIssue
// request along with their already-validated new values, so BuildIssueActivities
// can diff them against the pre-update issue without any extra DB lookups.
type IssueActivityContext struct {
	TitlePresent bool
	NewTitle     string

	DescriptionPresent bool
	NewDescription     string

	StatusPresent bool
	NewStatus     models.Status

	TeamPresent bool
	NewTeam     models.Team

	AssigneePresent bool
	NewAssigneeID   *uuid.UUID
	NewAssignee     *models.User

	PriorityLevelPresent bool
	NewPriorityLevelID   *uuid.UUID
	NewPriorityLevel     *models.PriorityLevel

	ProjectPresent bool
	NewProjectID   *uuid.UUID
	NewProject     *models.Project

	SprintPresent bool
	NewSprintID   *uuid.UUID
	NewSprint     *models.Sprint

	StartDatePresent bool
	NewStartDate     *time.Time

	DueDatePresent bool
	NewDueDate     *time.Time

	AddedTags   []models.Tag
	RemovedTags []models.Tag
}

func BuildIssueActivities(oldIssue models.Issue, ctx IssueActivityContext, createdByID uuid.UUID) []models.Activity {
	var activities []models.Activity

	add := func(field models.ActivityField, message string) {
		a := models.Activity{
			Message:       message,
			ActivityField: field,
			IssueID:       oldIssue.ID,
		}
		a.CreatedByID = createdByID
		activities = append(activities, a)
	}

	if ctx.TitlePresent && ctx.NewTitle != oldIssue.Title {
		add(models.ActivityFieldTitle, fmt.Sprintf("changed title to %q", ctx.NewTitle))
	}

	if ctx.DescriptionPresent && ctx.NewDescription != oldIssue.Description {
		add(models.ActivityFieldDescription, "updated description")
	}

	if ctx.StatusPresent && ctx.NewStatus.ID != oldIssue.StatusID {
		add(models.ActivityFieldStatus, fmt.Sprintf("changed status to %s", ctx.NewStatus.Name))
	}

	if ctx.TeamPresent && ctx.NewTeam.ID != oldIssue.TeamID {
		add(models.ActivityFieldTeam, fmt.Sprintf("moved to team %q", ctx.NewTeam.Name))
	}

	if ctx.AssigneePresent && !uuidPtrEqual(oldIssue.AssigneeID, ctx.NewAssigneeID) {
		switch {
		case ctx.NewAssigneeID == nil:
			add(models.ActivityFieldAssignee, "removed assignee")
		case oldIssue.AssigneeID == nil:
			add(models.ActivityFieldAssignee, fmt.Sprintf("assigned to %s", fullName(ctx.NewAssignee)))
		default:
			add(models.ActivityFieldAssignee, fmt.Sprintf("changed assignee to %s", fullName(ctx.NewAssignee)))
		}
	}

	if ctx.PriorityLevelPresent && !uuidPtrEqual(oldIssue.PriorityLevelID, ctx.NewPriorityLevelID) {
		switch {
		case ctx.NewPriorityLevelID == nil:
			add(models.ActivityFieldPriorityLevel, "removed priority")
		default:
			add(models.ActivityFieldPriorityLevel, fmt.Sprintf("changed priority to %s", ctx.NewPriorityLevel.Name))
		}
	}

	if ctx.ProjectPresent && !uuidPtrEqual(oldIssue.ProjectID, ctx.NewProjectID) {
		switch {
		case ctx.NewProjectID == nil:
			add(models.ActivityFieldProject, "removed from project")
		default:
			add(models.ActivityFieldProject, fmt.Sprintf("moved to project %q", ctx.NewProject.Name))
		}
	}

	if ctx.SprintPresent && !uuidPtrEqual(oldIssue.SprintID, ctx.NewSprintID) {
		switch {
		case ctx.NewSprintID == nil:
			add(models.ActivityFieldSprint, "removed from sprint")
		default:
			add(models.ActivityFieldSprint, fmt.Sprintf("added to sprint %q", ctx.NewSprint.Title))
		}
	}

	if ctx.StartDatePresent && !timePtrEqual(oldIssue.StartDate, ctx.NewStartDate) {
		switch {
		case ctx.NewStartDate == nil:
			add(models.ActivityFieldStartDate, "removed start date")
		default:
			add(models.ActivityFieldStartDate, fmt.Sprintf("set start date to %s", ctx.NewStartDate.Format(activityDateFormat)))
		}
	}

	if ctx.DueDatePresent && !timePtrEqual(oldIssue.DueDate, ctx.NewDueDate) {
		switch {
		case ctx.NewDueDate == nil:
			add(models.ActivityFieldDueDate, "removed due date")
		default:
			add(models.ActivityFieldDueDate, fmt.Sprintf("set due date to %s", ctx.NewDueDate.Format(activityDateFormat)))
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
		add(models.ActivityFieldTags, strings.Join(tagClauses, " and "))
	}

	return activities
}

// tagListClause formats a set of tags changed in the same update as a single
// clause, e.g. `tag bug` or `tags bug, urgent`, so a multi-tag edit produces
// one activity entry instead of one per tag.
func tagListClause(tags []models.Tag) string {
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

func fullName(u *models.User) string {
	return fmt.Sprintf("%s %s", u.FirstName, u.LastName)
}
