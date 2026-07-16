package repo

import (
	"context"
	"math"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	viewmodels "github.com/jjalbuenacabuyao/velocity/view-models"
	"gorm.io/gorm"
)

func GetProjectById(ctx context.Context, id uuid.UUID) (models.Project, error) {
	p, err := gorm.G[models.Project](database.DB).Preload("Teams", nil).Where("id = ?", id).First(ctx)
	if err != nil {
		return models.Project{}, err
	}

	return p, nil
}

func GetProjectsByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]models.Project, error) {
	p, err := gorm.G[models.Project](database.DB).Preload("Teams", nil).Where("workspace_id = ?", wID).Find(ctx)
	if err != nil {
		return []models.Project{}, err
	}

	return p, nil
}

func GetProjectsByTeamID(ctx context.Context, teamID uuid.UUID) ([]models.Project, error) {
	var projects []models.Project

	err := database.DB.WithContext(ctx).
		Model(&models.Project{}).
		Preload("Teams").
		Joins("JOIN project_team ON project_team.project_id = projects.id").
		Where("project_team.team_id = ?", teamID).
		Find(&projects).Error

	if err != nil {
		return []models.Project{}, err
	}

	return projects, nil
}

func GetProjectsWithDoneAndIssueCountByTeamID(ctx context.Context, teamID uuid.UUID) ([]viewmodels.ProjectWithDoneAndIssueCount, error) {
	var projects []viewmodels.ProjectWithDoneAndIssueCount

	// Counts every issue of the project, not just the requesting team's, so a
	// shared project reads the same everywhere it appears.
	const projectIssueCountsSelect = `projects.*,
	(SELECT COUNT(*)
	   FROM issues
	  WHERE issues.project_id = projects.id
	    AND issues.deleted_at IS NULL) AS issue_count,
	(SELECT COUNT(*)
	   FROM issues
	   JOIN statuses ON statuses.id = issues.status_id
	    AND statuses.deleted_at IS NULL
	  WHERE issues.project_id = projects.id
	    AND issues.deleted_at IS NULL
	    AND statuses.status_type = ?) AS done_issue_count`

	err := database.DB.WithContext(ctx).
		Model(&models.Project{}).
		Select(projectIssueCountsSelect, models.StatusTypeDone).
		Joins("JOIN project_team ON project_team.project_id = projects.id").
		Where("project_team.team_id = ?", teamID).
		Find(&projects).Error

	if err != nil {
		return []viewmodels.ProjectWithDoneAndIssueCount{}, err
	}

	for i := range projects {
		projects[i].DonePercentage = donePercentage(
			projects[i].DoneIssueCount,
			projects[i].IssueCount,
		)
	}

	return projects, nil
}

func donePercentage(done int, total int) int {
	if total <= 0 {
		return 0
	}

	return int(math.Round(float64(done) / float64(total) * 100))
}

func CreateProject(ctx context.Context, p models.Project) (models.Project, error) {
	err := gorm.G[models.Project](database.DB).Create(ctx, &p)
	if err != nil {
		return models.Project{}, err
	}

	return p, nil
}

func UpdateProject(ctx context.Context, projectID uuid.UUID, updates map[string]any) (models.Project, error) {
	result := database.DB.
		WithContext(ctx).
		Model(&models.Project{}).
		Where("id = ?", projectID).
		Updates(updates)

	if result.Error != nil {
		return models.Project{}, result.Error
	}
	if result.RowsAffected == 0 {
		return models.Project{}, gorm.ErrRecordNotFound
	}

	p, err := GetProjectById(ctx, projectID)
	if err != nil {
		return models.Project{}, err
	}

	return p, nil
}

func SetProjectTeams(ctx context.Context, projectID uuid.UUID, teams []models.Team) error {
	return database.DB.
		WithContext(ctx).
		Model(&models.Project{Base: models.Base{ID: projectID}}).
		Association("Teams").
		Replace(&teams)
}

func DeleteProject(ctx context.Context, projectID uuid.UUID) error {
	_, err := gorm.G[models.Project](database.DB).Where("id = ?", projectID).Delete(ctx)
	if err != nil {
		return err
	}

	return nil
}
