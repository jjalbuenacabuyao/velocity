package models

import (
	"context"
	"errors"
	"fmt"
	"time"
	"uuid"

	"go.laravel.com/date"
	"go.laravel.com/db"
)

// reminderHour is when people hear of their due dates, where they are.
const reminderHour = 8

// RemindOfDueDates tells each person, once a day from the morning on, which
// issues assigned to them are due that day or the next.
func RemindOfDueDates(ctx context.Context) error {
	zones, err := db.Select[string](ctx, `select distinct coalesce(time_zone, 'UTC') from users where due_date_reminders`)
	if err != nil {
		return err
	}

	var failed error
	for _, name := range zones {
		zone, err := time.LoadLocation(name)
		if err != nil {
			failed = errors.Join(failed, err)
			continue
		}
		now := date.Now(ctx).In(zone)
		if now.Hour() < reminderHour {
			continue
		}
		err = db.Transaction(ctx, func(ctx context.Context) error {
			return remindIn(ctx, name, now)
		})
		failed = errors.Join(failed, err)
	}

	return failed
}

// remindIn reminds those in a time zone who haven't been today.
func remindIn(ctx context.Context, zone string, now time.Time) error {
	today, tomorrow := now.Format(time.DateOnly), now.AddDate(0, 0, 1).Format(time.DateOnly)

	people, err := db.Select[uuid.UUID](ctx, `update users set reminded_on = ?
		where due_date_reminders and coalesce(time_zone, 'UTC') = ?
			and (reminded_on is null or reminded_on < ?)
		returning id`, today, zone, today)
	if err != nil || len(people) == 0 {
		return err
	}

	type dueIssue struct {
		ID          uuid.UUID
		WorkspaceID uuid.UUID
		AssigneeID  uuid.UUID
		IssueKey    string
		IsToday     bool
	}
	issues, err := db.Table("issues").
		Join("statuses", "statuses.id", "=", "issues.status_id").
		Join("workspace_user", "workspace_user.workspace_id", "=", "issues.workspace_id").
		WhereColumn("workspace_user.user_id", "=", "issues.assignee_id").
		WhereIn("issues.assignee_id", people).
		WhereIn("statuses.status_type", []StatusType{StatusBacklog, StatusInProgress}).
		WhereRaw("issues.due_date::date in (?::date, ?::date)", today, tomorrow).
		OrderBy("issues.due_date").
		OrderBy("issues.issue_key").
		Select("issues.id", "issues.workspace_id", "issues.assignee_id", "issues.issue_key").
		SelectRaw("issues.due_date::date = ?::date as is_today", today).
		Get[dueIssue](ctx)
	if err != nil {
		return err
	}

	reminders := map[uuid.UUID][]Notification{}
	for _, issue := range issues {
		day := "tomorrow"
		if issue.IsToday {
			day = "today"
		}
		reminders[issue.WorkspaceID] = append(reminders[issue.WorkspaceID], Notification{
			WorkspaceID: issue.WorkspaceID,
			RecipientID: issue.AssigneeID,
			Subject:     IssueSubject(issue.ID),
			Type:        NotificationReminder,
			Message:     fmt.Sprintf("%s: Due %s", issue.IssueKey, day),
		})
	}
	for _, notifications := range reminders {
		if err := deliver(ctx, notifications); err != nil {
			return err
		}
	}

	return nil
}
