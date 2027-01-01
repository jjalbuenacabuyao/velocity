package commands

import (
	"context"
	"fmt"

	"go.laravel.com/console"

	"app/models"
)

type EmptyTrash struct{}

func (*EmptyTrash) Name() string { return "trash:empty" }

func (*EmptyTrash) Description() string {
	return fmt.Sprintf("Delete for good what has been in the trash for %d days", models.TrashDays)
}

func (*EmptyTrash) Run(ctx context.Context, c *console.Console) error {
	gone, err := models.EmptyOldTrash(ctx)
	if err != nil {
		return err
	}

	c.Successf("Deleted %d trashed items for good.", gone)

	return nil
}
