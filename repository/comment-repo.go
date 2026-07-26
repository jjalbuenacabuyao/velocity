package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetCommentsByIssueID(ctx context.Context, issueID uuid.UUID) ([]models.Comment, error) {
	comments, err := gorm.G[models.Comment](database.DB).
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
		return []models.Comment{}, err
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

// normalizeCommentSlices keeps the client contract free of null arrays, replies
// included.
func normalizeCommentSlices(comment *models.Comment) {
	if comment.Attachments == nil {
		comment.Attachments = []models.CommentAttachment{}
	}

	if comment.Replies == nil {
		comment.Replies = []models.Comment{}
	}

	for i := range comment.Replies {
		if comment.Replies[i].Attachments == nil {
			comment.Replies[i].Attachments = []models.CommentAttachment{}
		}
	}
}

func GetCommentByID(ctx context.Context, id uuid.UUID) (models.Comment, error) {
	c, err := gorm.G[models.Comment](database.DB).Where("id = ?", id).First(ctx)
	if err != nil {
		return models.Comment{}, err
	}

	return c, nil
}

func CreateComment(ctx context.Context, comment models.Comment) (models.Comment, error) {
	comment.Replies = []models.Comment{}

	err := gorm.G[models.Comment](database.DB).Create(ctx, &comment)
	if err != nil {
		return models.Comment{}, err
	}

	return getCommentByIDWithAuthor(ctx, comment.ID)
}

func UpdateCommentContent(ctx context.Context, commentID uuid.UUID, content string) (models.Comment, error) {
	result := database.DB.
		WithContext(ctx).
		Model(&models.Comment{}).
		Where("id = ?", commentID).
		Update("content", content)

	if result.Error != nil {
		return models.Comment{}, result.Error
	}

	if result.RowsAffected == 0 {
		return models.Comment{}, gorm.ErrRecordNotFound
	}

	return getCommentByIDWithAuthor(ctx, commentID)
}

func DeleteComment(ctx context.Context, comment models.Comment) error {
	return database.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if comment.ParentCommentID == nil {
			replyIDs := tx.Model(&models.Comment{}).
				Select("id").
				Where("parent_comment_id = ?", comment.ID)

			if err := tx.Where("comment_id IN (?)", replyIDs).Delete(&models.CommentAttachment{}).Error; err != nil {
				return err
			}

			if err := tx.Where("parent_comment_id = ?", comment.ID).Delete(&models.Comment{}).Error; err != nil {
				return err
			}
		}

		if err := tx.Where("comment_id = ?", comment.ID).Delete(&models.CommentAttachment{}).Error; err != nil {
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

func getCommentByIDWithAuthor(ctx context.Context, id uuid.UUID) (models.Comment, error) {
	c, err := gorm.G[models.Comment](database.DB).
		Preload("CreatedBy", nil).
		Preload("Attachments", oldestFirst).
		Where("id = ?", id).
		First(ctx)
	if err != nil {
		return models.Comment{}, err
	}

	normalizeCommentSlices(&c)

	return c, nil
}
