package jobs

import (
	"context"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/queue"

	"app/automation"
	"app/models"
)

// RunScheduledAutomation is one run of an automation that came due.
type RunScheduledAutomation struct {
	AutomationID uuid.UUID
}

func (j RunScheduledAutomation) Handle(ctx context.Context) error {
	record, err := model.Query[models.Automation]().WhereEq("id", j.AutomationID).First(ctx)
	if db.IsNotFound(err) {
		return nil
	}
	if err != nil || !record.Enabled {
		return err
	}

	_, err = automation.Run(ctx, record, automation.Input{Source: models.RunFromSchedule})

	return err
}

// QueueDueAutomations queues a run of each automation whose time has come, and
// moves it on to its next. Moving it only if nothing else has keeps two
// schedulers from running it twice.
func QueueDueAutomations(ctx context.Context) error {
	now := time.Now().UTC()
	due, err := model.Query[models.Automation]().
		WhereEq("trigger_type", models.TriggerSchedule).
		WhereEq("enabled", true).
		Where("next_run_at", "<=", now).
		OrderBy("next_run_at").
		Limit(100).
		Get(ctx)
	if err != nil {
		return err
	}

	for _, record := range due {
		claimed, err := db.Table("automations").
			WhereEq("id", record.ID).
			WhereEq("next_run_at", *record.NextRunAt).
			Update(ctx, db.Values{"next_run_at": record.Trigger.V.NextRun(now)})
		if err != nil {
			return err
		}
		if claimed == 0 {
			continue
		}
		if _, err := queue.Dispatch(ctx, RunScheduledAutomation{AutomationID: record.ID}); err != nil {
			return err
		}
	}

	return nil
}
