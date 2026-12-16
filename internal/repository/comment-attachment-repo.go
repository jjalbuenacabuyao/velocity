package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type CommentAttachmentRepo struct {
	db *gorm.DB
}

func NewCommentAttachmentRepo(db *gorm.DB) *CommentAttachmentRepo {
	return &CommentAttachmentRepo{
		db: db,
	}
}

func (r *CommentAttachmentRepo) ReplaceCommentAttachments(
	ctx context.Context,
	commentID uuid.UUID,
	keepIDs []uuid.UUID,
	added []domain.CommentAttachment,
) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		removed := tx.Where("comment_id = ?", commentID)
		if len(keepIDs) > 0 {
			removed = removed.Where("id NOT IN ?", keepIDs)
		}

		if err := removed.Delete(&domain.CommentAttachment{}).Error; err != nil {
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
func (r *CommentAttachmentRepo) GetCommentAttachmentIDs(ctx context.Context, commentID uuid.UUID) ([]uuid.UUID, error) {
	var ids []uuid.UUID

	err := r.db.WithContext(ctx).
		Model(&domain.CommentAttachment{}).
		Where("comment_id = ?", commentID).
		Pluck("id", &ids).Error
	if err != nil {
		return nil, err
	}

	return ids, nil
}
