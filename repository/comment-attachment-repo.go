package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

// ReplaceCommentAttachments makes the comment's attachment set exactly keepIDs
// plus added: anything else linked to the comment is removed. Both halves run
// in one transaction so an edit never leaves a half-applied set.
func ReplaceCommentAttachments(
	ctx context.Context,
	commentID uuid.UUID,
	keepIDs []uuid.UUID,
	added []models.CommentAttachment,
) error {
	return database.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		removed := tx.Where("comment_id = ?", commentID)
		if len(keepIDs) > 0 {
			removed = removed.Where("id NOT IN ?", keepIDs)
		}

		if err := removed.Delete(&models.CommentAttachment{}).Error; err != nil {
			return err
		}

		if len(added) == 0 {
			return nil
		}

		for i := range added {
			added[i].CommentID = commentID
		}

		return tx.Create(&added).Error
	})
}

// GetCommentAttachmentIDs returns the ids currently linked to the comment, so a
// handler can tell a kept attachment from one that was never on this comment.
func GetCommentAttachmentIDs(ctx context.Context, commentID uuid.UUID) ([]uuid.UUID, error) {
	var ids []uuid.UUID

	err := database.DB.WithContext(ctx).
		Model(&models.CommentAttachment{}).
		Where("comment_id = ?", commentID).
		Pluck("id", &ids).Error
	if err != nil {
		return nil, err
	}

	return ids, nil
}
