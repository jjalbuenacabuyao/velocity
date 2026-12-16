package repository

import (
	"context"
	"errors"
	"sync"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/ctxkeys"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type UserRepo struct {
	db *gorm.DB
}

func NewUserRepo(db *gorm.DB) *UserRepo {
	return &UserRepo{
		db: db,
	}
}

func (r *UserRepo) GetUserByID(ctx context.Context, id uuid.UUID) (domain.User, error) {
	user, err := gorm.G[domain.User](r.db).Where("id = ?", id).First(ctx)
	if err != nil {
		return domain.User{}, err
	}

	return user, nil
}

func (r *UserRepo) GetUserByEmail(ctx context.Context, email string) (domain.User, error) {
	user, err := gorm.G[domain.User](r.db).Where("email = ?", email).First(ctx)
	if err != nil {
		return domain.User{}, err
	}

	return user, nil
}

func (r *UserRepo) GetUserBySupabaseUserID(ctx context.Context, sub string) (domain.User, error) {
	user, err := gorm.G[domain.User](r.db).Where("supabase_user_id = ?", sub).First(ctx)
	if err != nil {
		return domain.User{}, err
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
	user *domain.User
}

// WithCurrentUserCache returns ctx carrying an empty current-user cache. The
// auth middleware calls it once per request, after the token is verified.
func WithCurrentUserCache(ctx context.Context) context.Context {
	return context.WithValue(ctx, currentUserCacheKey{}, &currentUserCache{})
}

// GetCurrentUser resolves the caller from the verified token claims. Within a
// request it queries at most once: a success is cached (failures are not, so a
// caller that provisions the user can look again).
func (r *UserRepo) GetCurrentUser(ctx context.Context) (domain.User, error) {
	cache, _ := ctx.Value(currentUserCacheKey{}).(*currentUserCache)
	if cache == nil {
		return r.resolveCurrentUser(ctx)
	}

	cache.mu.Lock()
	defer cache.mu.Unlock()

	if cache.user != nil {
		return *cache.user, nil
	}

	user, err := r.resolveCurrentUser(ctx)
	if err != nil {
		return domain.User{}, err
	}
	cache.user = &user

	return user, nil
}

func (r *UserRepo) resolveCurrentUser(ctx context.Context) (domain.User, error) {
	sub, _ := ctx.Value(ctxkeys.SupabaseUserID).(string)
	email, _ := ctx.Value(ctxkeys.SupabaseEmail).(string)
	if sub == "" && email == "" {
		return domain.User{}, ErrNoCurrentUser
	}

	if sub != "" {
		user, err := r.GetUserBySupabaseUserID(ctx, sub)
		if err == nil {
			return user, nil
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return domain.User{}, err
		}
	}

	if email == "" {
		return domain.User{}, ErrNoCurrentUser
	}

	user, err := r.GetUserByEmail(ctx, email)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return domain.User{}, ErrNoCurrentUser
		}
		return domain.User{}, err
	}

	if user.SupabaseUserID != nil && *user.SupabaseUserID != sub {
		return domain.User{}, ErrNoCurrentUser
	}

	if user.SupabaseUserID == nil && sub != "" {
		linked, err := r.UpdateUser(ctx, user.ID, map[string]any{"supabase_user_id": sub})
		if err != nil {
			return domain.User{}, err
		}
		return linked, nil
	}

	return user, nil
}

func (r *UserRepo) GetMemberByWorkspaceID(ctx context.Context, wID uuid.UUID, uID uuid.UUID) (domain.User, error) {
	var member domain.User

	err := r.db.WithContext(ctx).
		Model(&domain.User{}).
		Joins("JOIN workspace_user ON workspace_user.user_id = users.id").
		Where("workspace_user.workspace_id = ? AND users.id = ?", wID, uID).
		First(&member).Error

	if err != nil {
		return domain.User{}, err
	}

	return member, nil
}

func (r *UserRepo) GetMembersByWorkspaceID(ctx context.Context, wID uuid.UUID, uIDs []uuid.UUID) ([]domain.User, error) {
	var members []domain.User

	err := r.db.WithContext(ctx).
		Model(&domain.User{}).
		Joins("JOIN workspace_user ON workspace_user.user_id = users.id").
		Where("workspace_user.workspace_id = ? AND users.id IN ?", wID, uIDs).
		Find(&members).Error

	if err != nil {
		return []domain.User{}, err
	}

	return members, nil
}

func (r *UserRepo) CreateUser(ctx context.Context, user domain.User) (domain.User, error) {
	err := gorm.G[domain.User](r.db).Create(ctx, &user)
	if err != nil {
		return domain.User{}, err
	}

	return user, nil
}

// HardDeleteUser permanently removes a user together with the workspaces they
// own. In other people's workspaces their issues, projects, comments and activity
// are removed too, while other people's work is kept: issues lose their link to a
// removed parent or project, and the user's pages pass to the workspace owner.
func (r *UserRepo) HardDeleteUser(ctx context.Context, userID uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// Call Unscoped() on tx for each query. A saved tx.Unscoped() handle is not
		// reusable: it keeps the model and conditions of its first query.
		var ownedWorkspaceIDs []uuid.UUID
		if err := tx.Unscoped().Model(&domain.Workspace{}).
			Where("created_by_id = ?", userID).
			Pluck("id", &ownedWorkspaceIDs).Error; err != nil {
			return err
		}
		for _, workspaceID := range ownedWorkspaceIDs {
			if err := HardPurgeWorkspaceTx(tx, workspaceID); err != nil {
				return err
			}
		}

		// What is left is in workspaces owned by others.
		if err := HardDeleteIssuesTx(tx, "created_by_id = ?", userID); err != nil {
			return err
		}
		if err := tx.Exec(
			"UPDATE issues SET project_id = NULL WHERE project_id IN (SELECT id FROM projects WHERE created_by_id = ?)",
			userID,
		).Error; err != nil {
			return err
		}
		if err := tx.Unscoped().Where("created_by_id = ?", userID).Delete(&domain.Project{}).Error; err != nil {
			return err
		}
		if err := HardDeleteCommentsByAuthorTx(tx, userID); err != nil {
			return err
		}
		if err := tx.Exec("DELETE FROM activities WHERE created_by_id = ?", userID).Error; err != nil {
			return err
		}

		// Pages are shared documents that others may have worked on, so they are
		// handed to the workspace owner instead of removed.
		if err := tx.Exec(
			`UPDATE pages SET created_by_id = workspaces.created_by_id FROM workspaces
			 WHERE workspaces.id = pages.workspace_id AND pages.created_by_id = ?`,
			userID,
		).Error; err != nil {
			return err
		}
		if err := tx.Exec("UPDATE pages SET updated_by_id = NULL WHERE updated_by_id = ?", userID).Error; err != nil {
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

func (r *UserRepo) UpdateUser(ctx context.Context, userID uuid.UUID, updates map[string]any) (domain.User, error) {
	result := r.db.
		WithContext(ctx).
		Model(&domain.User{}).
		Where("id = ?", userID).
		Updates(updates)

	if result.Error != nil {
		return domain.User{}, result.Error
	}
	if result.RowsAffected == 0 {
		return domain.User{}, gorm.ErrRecordNotFound
	}

	user, err := r.GetUserByID(ctx, userID)
	if err != nil {
		return domain.User{}, err
	}

	return user, nil
}
