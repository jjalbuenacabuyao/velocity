package repo

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func CreateNotifications(ctx context.Context, notifications []models.Notification) ([]models.Notification, error) {
	if len(notifications) == 0 {
		return notifications, nil
	}

	err := gorm.G[models.Notification](database.DB).CreateInBatches(ctx, &notifications, len(notifications))
	if err != nil {
		return []models.Notification{}, err
	}

	return notifications, nil
}

func GetNotificationsByRecipientID(ctx context.Context, recipientID uuid.UUID, limit int, offset int) ([]models.Notification, error) {
	notifications, err := gorm.G[models.Notification](database.DB).
		Preload("Actor", nil).
		Preload("Issue", nil).
		Where("recipient_id = ?", recipientID).
		Order("created_at desc").
		Limit(limit).
		Offset(offset).
		Find(ctx)
	if err != nil {
		return []models.Notification{}, err
	}

	return notifications, nil
}

func GetUnreadNotificationCount(ctx context.Context, recipientID uuid.UUID) (int64, error) {
	var count int64
	err := database.DB.WithContext(ctx).
		Model(&models.Notification{}).
		Where("recipient_id = ? AND read = false", recipientID).
		Count(&count).Error
	if err != nil {
		return 0, err
	}

	return count, nil
}

func MarkNotificationRead(ctx context.Context, id uuid.UUID, recipientID uuid.UUID) (models.Notification, error) {
	now := time.Now()

	result := database.DB.WithContext(ctx).
		Model(&models.Notification{}).
		Where("id = ? AND recipient_id = ?", id, recipientID).
		Updates(map[string]any{"read": true, "read_at": now})
	if result.Error != nil {
		return models.Notification{}, result.Error
	}
	if result.RowsAffected == 0 {
		return models.Notification{}, gorm.ErrRecordNotFound
	}

	n, err := gorm.G[models.Notification](database.DB).Where("id = ?", id).First(ctx)
	if err != nil {
		return models.Notification{}, err
	}

	return n, nil
}

func MarkAllNotificationsRead(ctx context.Context, recipientID uuid.UUID) error {
	now := time.Now()

	return database.DB.WithContext(ctx).
		Model(&models.Notification{}).
		Where("recipient_id = ? AND read = false", recipientID).
		Updates(map[string]any{"read": true, "read_at": now}).Error
}
