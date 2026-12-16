package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

type TeamRepo struct {
	db *gorm.DB
}

func NewTeamRepo(db *gorm.DB) *TeamRepo {
	return &TeamRepo{
		db: db,
	}
}

func (r *TeamRepo) GetTeamByID(ctx context.Context, id uuid.UUID) (domain.Team, error) {
	t, err := gorm.G[domain.Team](r.db).Where("id = ?", id).First(ctx)
	if err != nil {
		return domain.Team{}, err
	}

	return t, nil
}

func (r *TeamRepo) GetTeamInWorkspace(ctx context.Context, id uuid.UUID, wID uuid.UUID) (domain.Team, error) {
	t, err := gorm.G[domain.Team](r.db).
		Where("id = ? AND workspace_id = ?", id, wID).
		First(ctx)
	if err != nil {
		return domain.Team{}, err
	}

	return t, nil
}

func (r *TeamRepo) GetTeamsByIDs(ctx context.Context, ids []uuid.UUID) ([]domain.Team, error) {
	t, err := gorm.G[domain.Team](r.db).Where("id IN ?", ids).Find(ctx)
	if err != nil {
		return []domain.Team{}, err
	}

	return t, nil
}

func (r *TeamRepo) GetTeamsByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]domain.Team, error) {
	t, err := gorm.G[domain.Team](r.db).Where("workspace_id = ?", wID).Find(ctx)
	if err != nil {
		return []domain.Team{}, err
	}

	return t, nil
}

func (r *TeamRepo) GetTeamsByWorkspaceAndUserID(ctx context.Context, wID uuid.UUID, userId uuid.UUID) ([]domain.Team, error) {
	var teams []domain.Team

	err := r.db.WithContext(ctx).
		Model(&domain.Team{}).
		Joins("JOIN team_user ON team_user.team_id = teams.id").
		Where("teams.workspace_id = ?", wID).
		Where("team_user.user_id = ?", userId).
		Find(&teams).Error

	if err != nil {
		return []domain.Team{}, err
	}

	return teams, nil
}

func (r *TeamRepo) GetTeamRolesForUser(ctx context.Context, wID uuid.UUID, userID uuid.UUID) (map[uuid.UUID]domain.TeamRole, error) {
	type row struct {
		TeamID uuid.UUID
		Role   domain.TeamRole
	}

	var rows []row
	err := r.db.WithContext(ctx).
		Table("team_user").
		Select("team_user.team_id AS team_id, team_user.role AS role").
		Joins("JOIN teams ON teams.id = team_user.team_id").
		Where("teams.workspace_id = ? AND team_user.user_id = ?", wID, userID).
		Where("teams.deleted_at IS NULL").
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}

	roles := make(map[uuid.UUID]domain.TeamRole, len(rows))
	for _, item := range rows {
		roles[item.TeamID] = item.Role
	}

	return roles, nil
}

func (r *TeamRepo) CreateTeam(ctx context.Context, t domain.Team) (domain.Team, error) {
	err := gorm.G[domain.Team](r.db).Create(ctx, &t)
	if err != nil {
		return domain.Team{}, err
	}

	return t, nil
}

func (r *TeamRepo) DeleteTeam(ctx context.Context, teamID uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		children := []any{
			&domain.Issue{},
			&domain.Project{},
			&domain.Sprint{},
			&domain.View{},
		}

		for _, child := range children {
			if err := tx.Where("team_id = ?", teamID).Delete(child).Error; err != nil {
				return err
			}
		}

		if err := tx.Exec("DELETE FROM team_user WHERE team_id = ?", teamID).Error; err != nil {
			return err
		}

		result := tx.Where("id = ?", teamID).Delete(&domain.Team{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}

		return nil
	})
}

func (r *TeamRepo) UpdateTeam(ctx context.Context, teamID uuid.UUID, updates map[string]any) (domain.Team, error) {
	result := r.db.
		WithContext(ctx).
		Model(&domain.Team{}).
		Where("id = ?", teamID).
		Updates(updates)

	if result.Error != nil {
		return domain.Team{}, result.Error
	}
	if result.RowsAffected == 0 {
		return domain.Team{}, gorm.ErrRecordNotFound
	}

	t, err := r.GetTeamByID(ctx, teamID)
	if err != nil {
		return domain.Team{}, err
	}

	return t, nil
}
