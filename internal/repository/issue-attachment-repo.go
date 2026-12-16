package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type IssueAttachmentRepo struct {
	db *gorm.DB
}

func NewIssueAttachmentRepo(db *gorm.DB) *IssueAttachmentRepo {
	return &IssueAttachmentRepo{
		db: db,
	}
}

func (r *IssueAttachmentRepo) GetIssueAttachments(ctx context.Context, issueID uuid.UUID) ([]domain.IssueAttachment, error) {
	attachments, err := gorm.G[domain.IssueAttachment](r.db).
		Where("issue_id = ?", issueID).
		Order("created_at asc").
		Find(ctx)
	if err != nil {
		return []domain.IssueAttachment{}, err
	}

	if attachments == nil {
		return []domain.IssueAttachment{}, nil
	}

	return attachments, nil
}

func (r *IssueAttachmentRepo) CountIssueAttachments(ctx context.Context, issueID uuid.UUID) (int64, error) {
	var count int64

	err := r.db.WithContext(ctx).
		Model(&domain.IssueAttachment{}).
		Where("issue_id = ?", issueID).
		Count(&count).Error
	if err != nil {
		return 0, err
	}

	return count, nil
}

func (r *IssueAttachmentRepo) CreateIssueAttachments(
	ctx context.Context,
	issueID uuid.UUID,
	attachments []domain.IssueAttachment,
) ([]domain.IssueAttachment, error) {
	if len(attachments) == 0 {
		return []domain.IssueAttachment{}, nil
	}

	for i := range attachments {
		attachments[i].IssueID = issueID
	}

	if err := r.db.WithContext(ctx).Create(&attachments).Error; err != nil {
		return nil, err
	}

	return attachments, nil
}

func (r *IssueAttachmentRepo) GetIssueAttachmentByID(ctx context.Context, id uuid.UUID) (domain.IssueAttachment, error) {
	return gorm.G[domain.IssueAttachment](r.db).Where("id = ?", id).First(ctx)
}

func (r *IssueAttachmentRepo) DeleteIssueAttachment(ctx context.Context, id uuid.UUID) error {
	result := r.db.WithContext(ctx).
		Where("id = ?", id).
		Delete(&domain.IssueAttachment{})
	if result.Error != nil {
		return result.Error
	}

	if result.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}

	return nil
}
