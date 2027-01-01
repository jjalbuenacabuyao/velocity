package sprints

import (
	"context"
	"net/http"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/validation"
	"go.laravel.com/web"

	"app/handlers/issues"
	"app/models"
)

type FinishSprint struct {
	SprintStatusID uuid.UUID `json:"sprintStatusId"`
	// MoveTo is the sprint for the unfinished issues, or null for the backlog.
	// They stay in the finished sprint when it isn't sent.
	MoveTo validation.Sometimes[*uuid.UUID] `json:"moveTo"`
}

func (f *FinishSprint) Rules() validation.Rules {
	return validation.For(f)
}

type FinishedSprint struct {
	Sprint models.Sprint `json:"sprint"`
	Moved  int           `json:"moved"`
}

// Finish marks the sprint done and moves its unfinished issues on, all of it or
// nothing.
func Finish(r *web.Request) *web.Response {
	workspace, team, sprint, err := managed(r)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[FinishSprint]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	var moved int
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		// Read it again now that nothing else can change it.
		sprint, err = team.VisibleSprint(ctx, user, sprint.ID)
		if err != nil {
			return err
		}
		if done, err := sprint.IsIn(ctx, models.SprintDone); err != nil || done {
			return refuse(err, "This sprint is already finished")
		}

		// Before its unfinished issues move on, so that its report still has them.
		finishedAt := time.Now().UTC()
		if to, ok := form.MoveTo.Get(); ok {
			if err := checkTarget(ctx, &team, user, sprint.ID, to); err != nil {
				return err
			}
			if moved, err = issues.MoveUnfinished(ctx, &workspace, user, sprint.ID, to); err != nil {
				return err
			}
		}

		status := validation.Sometimes[uuid.UUID]{Value: form.SprintStatusID, Present: true}
		if err := save(ctx, &workspace, &team, &sprint, user, UpdateSprint{SprintStatusID: status}, finishedAt); err != nil {
			return err
		}
		if done, err := sprint.IsIn(ctx, models.SprintDone); err != nil || !done {
			return refuse(err, "Invalid sprint status")
		}

		return nil
	})
	if db.IsNotFound(err) {
		return web.Abort(http.StatusNotFound)
	}
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(FinishedSprint{Sprint: sprint, Moved: moved})
}

// checkTarget says whether the sprint can take another's unfinished issues.
func checkTarget(ctx context.Context, team *models.Team, user *models.User, from uuid.UUID, to *uuid.UUID) error {
	if to == nil {
		return nil
	}
	target, err := team.VisibleSprint(ctx, user, *to)
	if db.IsNotFound(err) || (err == nil && target.ID == from) {
		return refuse(nil, "Invalid sprint")
	}
	if err != nil {
		return err
	}
	if done, err := target.IsIn(ctx, models.SprintDone); err != nil || done {
		return refuse(err, "“"+target.Title+"” is already finished")
	}

	return nil
}

// refuse answers with the error, or with the reason when there is none.
func refuse(err error, reason string) error {
	if err != nil {
		return err
	}

	return web.Errorf(http.StatusBadRequest, "%s", reason)
}
