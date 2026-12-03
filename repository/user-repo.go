package repo

import (
	"context"
	"errors"
	"sync"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/ctxkeys"
	"github.com/jjalbuenacabuyao/velocity/database"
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

func GetUserBySupabaseUserID(ctx context.Context, sub string) (models.User, error) {
	user, err := gorm.G[models.User](database.DB).Where("supabase_user_id = ?", sub).First(ctx)
	if err != nil {
		return models.User{}, err
	}

	return user, nil
}

var ErrNoCurrentUser = errors.New("current user not found")

type currentUserCacheKey struct{}

// currentUserCache memoizes the current user for one request. It rides in the
// request context as a pointer, so the first successful GetCurrentUser fills it
// for every later caller — middleware, handler and helpers alike. The mutex
// covers background tasks, which keep the request's context values.
type currentUserCache struct {
	mu   sync.Mutex
	user *models.User
}

// WithCurrentUserCache returns ctx carrying an empty current-user cache. The
// auth middleware calls it once per request, after the token is verified.
func WithCurrentUserCache(ctx context.Context) context.Context {
	return context.WithValue(ctx, currentUserCacheKey{}, &currentUserCache{})
}

// GetCurrentUser resolves the caller from the verified token claims. Within a
// request it queries at most once: a success is cached (failures are not, so a
// caller that provisions the user can look again).
func GetCurrentUser(ctx context.Context) (models.User, error) {
	cache, _ := ctx.Value(currentUserCacheKey{}).(*currentUserCache)
	if cache == nil {
		return resolveCurrentUser(ctx)
	}

	cache.mu.Lock()
	defer cache.mu.Unlock()

	if cache.user != nil {
		return *cache.user, nil
	}

	user, err := resolveCurrentUser(ctx)
	if err != nil {
		return models.User{}, err
	}
	cache.user = &user

	return user, nil
}

func resolveCurrentUser(ctx context.Context) (models.User, error) {
	sub, _ := ctx.Value(ctxkeys.SupabaseUserID).(string)
	email, _ := ctx.Value(ctxkeys.SupabaseEmail).(string)
	if sub == "" && email == "" {
		return models.User{}, ErrNoCurrentUser
	}

	if sub != "" {
		user, err := GetUserBySupabaseUserID(ctx, sub)
		if err == nil {
			return user, nil
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return models.User{}, err
		}
	}

	if email == "" {
		return models.User{}, ErrNoCurrentUser
	}

	user, err := GetUserByEmail(ctx, email)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return models.User{}, ErrNoCurrentUser
		}
		return models.User{}, err
	}

	if user.SupabaseUserID != nil && *user.SupabaseUserID != sub {
		return models.User{}, ErrNoCurrentUser
	}

	if user.SupabaseUserID == nil && sub != "" {
		linked, err := UpdateUser(ctx, user.ID, map[string]any{"supabase_user_id": sub})
		if err != nil {
			return models.User{}, err
		}
		return linked, nil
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

func CreateUser(ctx context.Context, user models.User) (models.User, error) {
	err := gorm.G[models.User](database.DB).Create(ctx, &user)
	if err != nil {
		return models.User{}, err
	}

	return user, nil
}

func HardDeleteUser(ctx context.Context, userID uuid.UUID) error {
	return database.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		u := tx.Unscoped()

		var ownedWorkspaceIDs []uuid.UUID
		if err := u.Model(&models.Workspace{}).
			Where("created_by_id = ?", userID).
			Pluck("id", &ownedWorkspaceIDs).Error; err != nil {
			return err
		}
		for _, workspaceID := range ownedWorkspaceIDs {
			if err := HardPurgeWorkspaceTx(tx, workspaceID); err != nil {
				return err
			}
		}

		// Issues and projects the user created in workspaces owned by others.
		if err := HardDeleteIssuesTx(tx, "created_by_id = ?", userID); err != nil {
			return err
		}
		if err := u.Where("created_by_id = ?", userID).Delete(&models.Project{}).Error; err != nil {
			return err
		}

		// The user's own membership rows everywhere else.
		if err := tx.Exec("DELETE FROM workspace_user WHERE user_id = ?", userID).Error; err != nil {
			return err
		}
		if err := tx.Exec("DELETE FROM team_user WHERE user_id = ?", userID).Error; err != nil {
			return err
		}

		result := tx.Exec("DELETE FROM users WHERE id = ?", userID)
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}

		return nil
	})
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
