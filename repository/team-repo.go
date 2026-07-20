package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func GetTeamByID(ctx context.Context, id uuid.UUID) (models.Team, error) {
	t, err := gorm.G[models.Team](database.DB).Where("id = ?", id).First(ctx)
	if err != nil {
		return models.Team{}, err
	}

	return t, nil
}

func GetTeamInWorkspace(ctx context.Context, id uuid.UUID, wID uuid.UUID) (models.Team, error) {
	t, err := gorm.G[models.Team](database.DB).
		Where("id = ? AND workspace_id = ?", id, wID).
		First(ctx)
	if err != nil {
		return models.Team{}, err
	}

	return t, nil
}

func GetTeamsByIDs(ctx context.Context, ids []uuid.UUID) ([]models.Team, error) {
	t, err := gorm.G[models.Team](database.DB).Where("id IN ?", ids).Find(ctx)
	if err != nil {
		return []models.Team{}, err
	}

	return t, nil
}

func GetTeamsByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]models.Team, error) {
	t, err := gorm.G[models.Team](database.DB).Where("workspace_id = ?", wID).Find(ctx)
	if err != nil {
		return []models.Team{}, err
	}

	return t, nil
}

func GetTeamsByWorkspaceAndUserID(ctx context.Context, wID uuid.UUID, userId uuid.UUID) ([]models.Team, error) {
	var teams []models.Team

	err := database.DB.WithContext(ctx).
		Model(&models.Team{}).
		Joins("JOIN team_user ON team_user.team_id = teams.id").
		Where("teams.workspace_id = ?", wID).
		Where("team_user.user_id = ?", userId).
		Find(&teams).Error

	if err != nil {
		return []models.Team{}, err
	}

	return teams, nil
}

// GetTeamRolesForUser returns the user's role in every team of a workspace they
// belong to, keyed by team id. Used to scope which issues a user may see.
func GetTeamRolesForUser(ctx context.Context, wID uuid.UUID, userID uuid.UUID) (map[uuid.UUID]models.TeamRole, error) {
	type row struct {
		TeamID uuid.UUID
		Role   models.TeamRole
	}

	var rows []row
	err := database.DB.WithContext(ctx).
		Table("team_user").
		Select("team_user.team_id AS team_id, team_user.role AS role").
		Joins("JOIN teams ON teams.id = team_user.team_id").
		Where("teams.workspace_id = ? AND team_user.user_id = ?", wID, userID).
		Where("teams.deleted_at IS NULL").
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}

	roles := make(map[uuid.UUID]models.TeamRole, len(rows))
	for _, r := range rows {
		roles[r.TeamID] = r.Role
	}

	return roles, nil
}

func CreateTeam(ctx context.Context, t models.Team) (models.Team, error) {
	err := gorm.G[models.Team](database.DB).Create(ctx, &t)
	if err != nil {
		return models.Team{}, err
	}

	return t, nil
}

func DeleteTeam(ctx context.Context, teamID uuid.UUID) error {
	return database.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		children := []any{
			&models.Issue{},
			&models.Project{},
			&models.Sprint{},
			&models.View{},
		}

		for _, child := range children {
			if err := tx.Where("team_id = ?", teamID).Delete(child).Error; err != nil {
				return err
			}
		}

		if err := tx.Exec("DELETE FROM team_user WHERE team_id = ?", teamID).Error; err != nil {
			return err
		}

		result := tx.Where("id = ?", teamID).Delete(&models.Team{})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}

		return nil
	})
}

func UpdateTeam(ctx context.Context, teamID uuid.UUID, updates map[string]any) (models.Team, error) {
	result := database.DB.
		WithContext(ctx).
		Model(&models.Team{}).
		Where("id = ?", teamID).
		Updates(updates)

	if result.Error != nil {
		return models.Team{}, result.Error
	}
	if result.RowsAffected == 0 {
		return models.Team{}, gorm.ErrRecordNotFound
	}

	t, err := GetTeamByID(ctx, teamID)
	if err != nil {
		return models.Team{}, err
	}

	return t, nil
}
