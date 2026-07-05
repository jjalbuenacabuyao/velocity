package repo

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/middleware"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetUserByID(ctx context.Context, id uuid.UUID) (models.User, error) {
	user, err := gorm.G[models.User](database.DB).Where("id = ?", id).First(ctx)
	if err != nil {
		return models.User{}, err
	}

	return user, nil
}

func GetUserByEmail(ctx context.Context, email string) (models.User, error) {
	user, err := gorm.G[models.User](database.DB).Where("email = ?", email).First(ctx)
	if err != nil {
		return models.User{}, err
	}

	return user, nil
}

func GetCurrentUser(ctx context.Context) (models.User, error) {
	email, ok := ctx.Value(middleware.SupabaseEmailContextKey).(string)
	if !ok || email == "" {
		return models.User{}, errors.New("current user not found")
	}

	user, err := GetUserByEmail(ctx, email)
	if err != nil {
		return models.User{}, err
	}

	return user, nil
}

func GetMemberByWorkspaceID(ctx context.Context, wID uuid.UUID, uID uuid.UUID) (models.User, error) {
	var member models.User

	err := database.DB.WithContext(ctx).
		Model(&models.User{}).
		Joins("JOIN workspace_user ON workspace_user.user_id = users.id").
		Where("workspace_user.workspace_id = ? AND users.id = ?", wID, uID).
		First(&member).Error

	if err != nil {
		return models.User{}, err
	}

	return member, nil
}

func GetMembersByWorkspaceID(ctx context.Context, wID uuid.UUID, uIDs []uuid.UUID) ([]models.User, error) {
	var members []models.User

	err := database.DB.WithContext(ctx).
		Model(&models.User{}).
		Joins("JOIN workspace_user ON workspace_user.user_id = users.id").
		Where("workspace_user.workspace_id = ? AND users.id IN ?", wID, uIDs).
		Find(&members).Error

	if err != nil {
		return []models.User{}, err
	}

	return members, nil
}

func GetAllMembersByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]models.User, error) {
	var members []models.User

	err := database.DB.WithContext(ctx).
		Model(&models.User{}).
		Joins("JOIN workspace_user ON workspace_user.user_id = users.id").
		Where("workspace_user.workspace_id = ?", wID).
		Find(&members).Error

	if err != nil {
		return []models.User{}, err
	}

	return members, nil
}

func CreateUser(ctx context.Context, user models.User) (models.User, error) {
	err := gorm.G[models.User](database.DB).Create(ctx, &user)
	if err != nil {
		return models.User{}, err
	}

	return user, nil
}

func UpdateUser(ctx context.Context, userID uuid.UUID, updates map[string]any) (models.User, error) {
	result := database.DB.
		WithContext(ctx).
		Model(&models.User{}).
		Where("id = ?", userID).
		Updates(updates)

	if result.Error != nil {
		return models.User{}, result.Error
	}
	if result.RowsAffected == 0 {
		return models.User{}, gorm.ErrRecordNotFound
	}

	user, err := GetUserByID(ctx, userID)
	if err != nil {
		return models.User{}, err
	}

	return user, nil
}
