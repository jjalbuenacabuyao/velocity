package repository

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type NotificationRepo struct {
	db *gorm.DB
}

func NewNotificationRepo(db *gorm.DB) *NotificationRepo {
	return &NotificationRepo{
		db: db,
	}
}

func (r *NotificationRepo) CreateNotifications(ctx context.Context, notifications []domain.Notification) ([]domain.Notification, error) {
	if len(notifications) == 0 {
		return notifications, nil
	}

	err := gorm.G[domain.Notification](r.db).CreateInBatches(ctx, &notifications, len(notifications))
	if err != nil {
		return []domain.Notification{}, err
	}

	return notifications, nil
}

func (r *NotificationRepo) GetNotificationsByRecipientID(ctx context.Context, recipientID uuid.UUID, limit int, offset int) ([]domain.Notification, error) {
	notifications, err := gorm.G[domain.Notification](r.db).
		Preload("Actor", nil).
		Preload("Issue", nil).
		Where("recipient_id = ?", recipientID).
		Order("created_at desc").
		Limit(limit).
		Offset(offset).
		Find(ctx)
	if err != nil {
		return []domain.Notification{}, err
	}

	return notifications, nil
}

func (r *NotificationRepo) GetUnreadNotificationCount(ctx context.Context, recipientID uuid.UUID) (int64, error) {
	var count int64
	err := r.db.WithContext(ctx).
		Model(&domain.Notification{}).
		Where("recipient_id = ? AND read = false", recipientID).
		Count(&count).Error
	if err != nil {
		return 0, err
	}

	return count, nil
}

func (r *NotificationRepo) MarkNotificationRead(ctx context.Context, id uuid.UUID, recipientID uuid.UUID) (domain.Notification, error) {
	now := time.Now()

	result := r.db.WithContext(ctx).
		Model(&domain.Notification{}).
		Where("id = ? AND recipient_id = ?", id, recipientID).
		Updates(map[string]any{"read": true, "read_at": now})
	if result.Error != nil {
		return domain.Notification{}, result.Error
	}
	if result.RowsAffected == 0 {
		return domain.Notification{}, gorm.ErrRecordNotFound
	}

	n, err := gorm.G[domain.Notification](r.db).Where("id = ?", id).First(ctx)
	if err != nil {
		return domain.Notification{}, err
	}

	return n, nil
}

func (r *NotificationRepo) MarkAllNotificationsRead(ctx context.Context, recipientID uuid.UUID) error {
	now := time.Now()

	return r.db.WithContext(ctx).
		Model(&domain.Notification{}).
		Where("recipient_id = ? AND read = false", recipientID).
		Updates(map[string]any{"read": true, "read_at": now}).Error
}
