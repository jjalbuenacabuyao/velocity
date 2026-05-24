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

var ErrCurrentUserNotFound = errors.New("current user not found in request context")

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
		return models.User{}, ErrCurrentUserNotFound
	}

	user, err := GetUserByEmail(ctx, email)
	if err != nil {
		return models.User{}, err
	}

	return user, nil
}

func CreateUser(ctx context.Context, user models.User) (models.User, error) {
	err := gorm.G[models.User](database.DB).Create(ctx, &user)
	if err != nil {
		return models.User{}, err
	}

	return user, nil
}
