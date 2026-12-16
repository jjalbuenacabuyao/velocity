package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type CommentRepo struct {
	db *gorm.DB
}

func NewCommentRepo(db *gorm.DB) *CommentRepo {
	return &CommentRepo{
		db: db,
	}
}

func (r *CommentRepo) GetCommentsByIssueID(ctx context.Context, issueID uuid.UUID) ([]domain.Comment, error) {
	comments, err := gorm.G[domain.Comment](r.db).
		Preload("CreatedBy", nil).
		Preload("Attachments", oldestFirst).
		Preload("Replies", func(db gorm.PreloadBuilder) error {
			db.Order("created_at asc")
			return nil
		}).
		Preload("Replies.CreatedBy", nil).
		Preload("Replies.Attachments", oldestFirst).
		Where("issue_id = ? AND parent_comment_id IS NULL", issueID).
		Order("created_at desc").
		Find(ctx)
	if err != nil {
		return []domain.Comment{}, err
	}

	for i := range comments {
		normalizeCommentSlices(&comments[i])
	}

	return comments, nil
}

func oldestFirst(db gorm.PreloadBuilder) error {
	db.Order("created_at asc")
	return nil
}

func normalizeCommentSlices(comment *domain.Comment) {
	if comment.Attachments == nil {
		comment.Attachments = []domain.CommentAttachment{}
	}

	if comment.Replies == nil {
		comment.Replies = []domain.Comment{}
	}

	for i := range comment.Replies {
		if comment.Replies[i].Attachments == nil {
			comment.Replies[i].Attachments = []domain.CommentAttachment{}
		}
	}
}

func (r *CommentRepo) GetCommentByID(ctx context.Context, id uuid.UUID) (domain.Comment, error) {
	c, err := gorm.G[domain.Comment](r.db).Where("id = ?", id).First(ctx)
	if err != nil {
		return domain.Comment{}, err
	}

	return c, nil
}

func (r *CommentRepo) CreateComment(ctx context.Context, comment domain.Comment) (domain.Comment, error) {
	comment.Replies = []domain.Comment{}

	err := gorm.G[domain.Comment](r.db).Create(ctx, &comment)
	if err != nil {
		return domain.Comment{}, err
	}

	return r.getCommentByIDWithAuthor(ctx, comment.ID)
}

func (r *CommentRepo) UpdateCommentContent(ctx context.Context, commentID uuid.UUID, content string) (domain.Comment, error) {
	result := r.db.
		WithContext(ctx).
		Model(&domain.Comment{}).
		Where("id = ?", commentID).
		Update("content", content)

	if result.Error != nil {
		return domain.Comment{}, result.Error
	}

	if result.RowsAffected == 0 {
		return domain.Comment{}, gorm.ErrRecordNotFound
	}

	return r.getCommentByIDWithAuthor(ctx, commentID)
}

func (r *CommentRepo) DeleteComment(ctx context.Context, comment domain.Comment) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if comment.ParentCommentID == nil {
			replyIDs := tx.Model(&domain.Comment{}).
				Select("id").
				Where("parent_comment_id = ?", comment.ID)

			if err := tx.Where("comment_id IN (?)", replyIDs).Delete(&domain.CommentAttachment{}).Error; err != nil {
				return err
			}

			if err := tx.Where("parent_comment_id = ?", comment.ID).Delete(&domain.Comment{}).Error; err != nil {
				return err
			}
		}

		if err := tx.Where("comment_id = ?", comment.ID).Delete(&domain.CommentAttachment{}).Error; err != nil {
			return err
		}

		result := tx.Delete(&comment)
		if result.Error != nil {
			return result.Error
		}

		if result.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}

		return nil
	})
}

// HardDeleteCommentsByAuthorTx permanently removes the comments a user wrote,
// the replies under them (which DeleteComment also removes) and the files on all
// of those, inside an existing transaction. It exists for account deletion, so
// it includes soft-deleted comments, which still reference their author.
func HardDeleteCommentsByAuthorTx(tx *gorm.DB, userID uuid.UUID) error {
	var commentIDs []uuid.UUID
	if err := tx.Unscoped().
		Model(&domain.Comment{}).
		Where(
			"created_by_id = ? OR parent_comment_id IN (SELECT id FROM comments WHERE created_by_id = ?)",
			userID, userID,
		).
		Pluck("id", &commentIDs).Error; err != nil {
		return err
	}
	if len(commentIDs) == 0 {
		return nil
	}

	if err := tx.Exec("DELETE FROM comment_attachments WHERE comment_id IN ?", commentIDs).Error; err != nil {
		return err
	}

	return tx.Unscoped().Where("id IN ?", commentIDs).Delete(&domain.Comment{}).Error
}

func (r *CommentRepo) getCommentByIDWithAuthor(ctx context.Context, id uuid.UUID) (domain.Comment, error) {
	c, err := gorm.G[domain.Comment](r.db).
		Preload("CreatedBy", nil).
		Preload("Attachments", oldestFirst).
		Where("id = ?", id).
		First(ctx)
	if err != nil {
		return domain.Comment{}, err
	}

	normalizeCommentSlices(&c)

	return c, nil
}
