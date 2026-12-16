package repository

import (
	"context"
	"math"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	viewmodels "github.com/jjalbuenacabuyao/velocity/internal/view-models"
	"gorm.io/gorm"
)

type ProjectRepo struct {
	db *gorm.DB
}

func NewProjectRepo(db *gorm.DB) *ProjectRepo {
	return &ProjectRepo{
		db: db,
	}
}

func (r *ProjectRepo) GetProjectById(ctx context.Context, id uuid.UUID) (domain.Project, error) {
	p, err := gorm.G[domain.Project](r.db).Preload("Team", nil).Where("id = ?", id).First(ctx)
	if err != nil {
		return domain.Project{}, err
	}

	return p, nil
}

func (r *ProjectRepo) GetProjectsByWorkspaceID(ctx context.Context, wID uuid.UUID) ([]domain.Project, error) {
	p, err := gorm.G[domain.Project](r.db).Preload("Team", nil).Where("workspace_id = ?", wID).Find(ctx)
	if err != nil {
		return []domain.Project{}, err
	}

	return p, nil
}

func (r *ProjectRepo) GetProjectsByTeamID(ctx context.Context, teamID uuid.UUID) ([]domain.Project, error) {
	var projects []domain.Project

	err := r.db.WithContext(ctx).
		Model(&domain.Project{}).
		Preload("Team").
		Where("team_id = ?", teamID).
		Find(&projects).Error

	if err != nil {
		return []domain.Project{}, err
	}

	return projects, nil
}

func (r *ProjectRepo) GetProjectsWithDoneAndIssueCountByTeamID(ctx context.Context, teamID uuid.UUID) ([]viewmodels.ProjectWithDoneAndIssueCount, error) {
	var projects []viewmodels.ProjectWithDoneAndIssueCount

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

	err := r.db.WithContext(ctx).
		Model(&domain.Project{}).
		Select(projectIssueCountsSelect, domain.StatusTypeDone).
		Where("projects.team_id = ?", teamID).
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

func (r *ProjectRepo) CreateProject(ctx context.Context, p domain.Project) (domain.Project, error) {
	err := gorm.G[domain.Project](r.db).Create(ctx, &p)
	if err != nil {
		return domain.Project{}, err
	}

	return p, nil
}

func (r *ProjectRepo) UpdateProject(ctx context.Context, projectID uuid.UUID, updates map[string]any) (domain.Project, error) {
	result := r.db.
		WithContext(ctx).
		Model(&domain.Project{}).
		Where("id = ?", projectID).
		Updates(updates)

	if result.Error != nil {
		return domain.Project{}, result.Error
	}
	if result.RowsAffected == 0 {
		return domain.Project{}, gorm.ErrRecordNotFound
	}

	p, err := r.GetProjectById(ctx, projectID)
	if err != nil {
		return domain.Project{}, err
	}

	return p, nil
}

func (r *ProjectRepo) DeleteProject(ctx context.Context, projectID uuid.UUID) error {
	_, err := gorm.G[domain.Project](r.db).Where("id = ?", projectID).Delete(ctx)
	if err != nil {
		return err
	}

	return nil
}
