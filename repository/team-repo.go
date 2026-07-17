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

func CreateTeam(ctx context.Context, t models.Team) (models.Team, error) {
	err := gorm.G[models.Team](database.DB).Create(ctx, &t)
	if err != nil {
		return models.Team{}, err
	}

	return t, nil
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
