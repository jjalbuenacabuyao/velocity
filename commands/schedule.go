package commands

import (
	"context"

	"go.laravel.com/schedule"

	"app/jobs"
	"app/models"
)

func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Command("attachments:prune").Daily()
	s.Command("trash:empty").Daily()
	s.Call("automations:queue-due", jobs.QueueDueAutomations).EveryMinute()
	s.Call("notifications:queue-emails", jobs.QueueNotificationEmails).EveryMinute()
	// Every quarter of an hour, as that is how finely time zones are set.
	s.Call("due-dates:remind", models.RemindOfDueDates).EveryFifteenMinutes()
}
