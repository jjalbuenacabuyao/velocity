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
		Preload("Replies", func(db gorm.PreloadBuilder) error {
			db.Order("created_at asc")
			return nil
		}).
		Preload("Replies.CreatedBy", nil).
		Where("issue_id = ? AND parent_comment_id IS NULL", issueID).
		Order("created_at desc").
		Find(ctx)
	if err != nil {
		return []models.Comment{}, err
	}

	for i := range comments {
		if comments[i].Replies == nil {
			comments[i].Replies = []models.Comment{}
		}
	}

	return comments, nil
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
			if err := tx.Where("parent_comment_id = ?", comment.ID).Delete(&models.Comment{}).Error; err != nil {
				return err
			}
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
		Where("id = ?", id).
		First(ctx)
	if err != nil {
		return models.Comment{}, err
	}

	if c.Replies == nil {
		c.Replies = []models.Comment{}
	}

	return c, nil
}
