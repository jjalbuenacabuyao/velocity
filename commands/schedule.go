package commands

import (
	"context"

	"go.laravel.com/schedule"

	"app/jobs"
)

func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Command("attachments:prune").Daily()
	s.Call("automations:queue-due", jobs.QueueDueAutomations).EveryMinute()
}
