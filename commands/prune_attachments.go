package commands

import (
	"context"
	"time"

	"go.laravel.com/console"
	"go.laravel.com/date"
	"go.laravel.com/model"

	"app/models"
)

// PruneAttachments clears away uploads that were never put on an issue or a
// comment, such as those of a tab closed halfway through writing one.
type PruneAttachments struct{}

func (*PruneAttachments) Name() string { return "attachments:prune" }

func (*PruneAttachments) Description() string {
	return "Delete uploads abandoned for more than a day"
}

func (*PruneAttachments) Run(ctx context.Context, c *console.Console) error {
	// An upload still receiving parts keeps being updated, so this leaves it.
	abandoned, err := model.Query[models.Attachment]().
		WhereNull("attached_at").
		Where("updated_at", "<", date.Now(ctx).Add(-24*time.Hour)).
		Get(ctx)
	if err != nil {
		return err
	}

	pruned := 0
	for _, upload := range abandoned {
		// Unless it was put somewhere since the query.
		deleted, err := model.Query[models.Attachment]().WhereEq("id", upload.ID).WhereNull("attached_at").Delete(ctx)
		if err != nil {
			return err
		}
		if deleted > 0 {
			models.DeleteAttachmentFiles(ctx, []models.Attachment{upload})
			pruned++
		}
	}

	c.Successf("Deleted %d abandoned uploads.", pruned)

	return nil
}
