package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetIssueAttachments(ctx context.Context, issueID uuid.UUID) ([]models.IssueAttachment, error) {
	attachments, err := gorm.G[models.IssueAttachment](database.DB).
		Where("issue_id = ?", issueID).
		Order("created_at asc").
		Find(ctx)
	if err != nil {
		return []models.IssueAttachment{}, err
	}

	if attachments == nil {
		return []models.IssueAttachment{}, nil
	}

	return attachments, nil
}

func CountIssueAttachments(ctx context.Context, issueID uuid.UUID) (int64, error) {
	var count int64

	err := database.DB.WithContext(ctx).
		Model(&models.IssueAttachment{}).
		Where("issue_id = ?", issueID).
		Count(&count).Error
	if err != nil {
		return 0, err
	}

	return count, nil
}

func CreateIssueAttachments(
	ctx context.Context,
	issueID uuid.UUID,
	attachments []models.IssueAttachment,
) ([]models.IssueAttachment, error) {
	if len(attachments) == 0 {
		return []models.IssueAttachment{}, nil
	}

	for i := range attachments {
		attachments[i].IssueID = issueID
	}

	if err := database.DB.WithContext(ctx).Create(&attachments).Error; err != nil {
		return nil, err
	}

	return attachments, nil
}

func GetIssueAttachmentByID(ctx context.Context, id uuid.UUID) (models.IssueAttachment, error) {
	return gorm.G[models.IssueAttachment](database.DB).Where("id = ?", id).First(ctx)
}

func DeleteIssueAttachment(ctx context.Context, id uuid.UUID) error {
	result := database.DB.WithContext(ctx).
		Where("id = ?", id).
		Delete(&models.IssueAttachment{})
	if result.Error != nil {
		return result.Error
	}

	if result.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}

	return nil
}
