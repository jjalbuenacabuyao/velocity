package repository

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	viewmodels "github.com/jjalbuenacabuyao/velocity/internal/view-models"
	"gorm.io/gorm"
)

type PageRepo struct {
	db *gorm.DB
}

func NewPageRepo(db *gorm.DB) *PageRepo {
	return &PageRepo{
		db: db,
	}
}

// Every column except content — list responses never carry the document body.
var pageSummaryColumns = []string{
	"id", "created_at", "updated_at", "title", "team_id",
	"created_by_id", "updated_by_id",
}

func (r *PageRepo) GetPageByID(ctx context.Context, id uuid.UUID) (domain.Page, error) {
	return r.getPageByIDWithAuthors(ctx, id)
}

func (r *PageRepo) GetWorkspacePages(ctx context.Context, wID uuid.UUID) ([]viewmodels.PageSummary, error) {
	return r.findPageSummaries(ctx, func(db *gorm.DB) *gorm.DB {
		return db.Where("workspace_id = ? AND team_id IS NULL", wID)
	})
}

func (r *PageRepo) GetTeamPages(ctx context.Context, teamID uuid.UUID) ([]viewmodels.PageSummary, error) {
	return r.findPageSummaries(ctx, func(db *gorm.DB) *gorm.DB {
		return db.Where("team_id = ?", teamID)
	})
}

func (r *PageRepo) CreatePage(ctx context.Context, page domain.Page) (domain.Page, error) {
	if err := gorm.G[domain.Page](r.db).Create(ctx, &page); err != nil {
		return domain.Page{}, err
	}

	return r.getPageByIDWithAuthors(ctx, page.ID)
}

func (r *PageRepo) UpdatePage(ctx context.Context, pageID uuid.UUID, updates map[string]any) (domain.Page, error) {
	result := r.db.
		WithContext(ctx).
		Model(&domain.Page{}).
		Where("id = ?", pageID).
		Updates(updates)

	if result.Error != nil {
		return domain.Page{}, result.Error
	}

	if result.RowsAffected == 0 {
		return domain.Page{}, gorm.ErrRecordNotFound
	}

	return r.getPageByIDWithAuthors(ctx, pageID)
}

func (r *PageRepo) DeletePage(ctx context.Context, page domain.Page) error {
	result := r.db.WithContext(ctx).Delete(&page)
	if result.Error != nil {
		return result.Error
	}

	if result.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}

	return nil
}

// findPageSummaries selects the summary columns only, then maps to the view
// model. The associations are preloaded rather than joined so the author
// shape matches every other endpoint.
func (r *PageRepo) findPageSummaries(ctx context.Context, scope func(*gorm.DB) *gorm.DB) ([]viewmodels.PageSummary, error) {
	var pages []domain.Page

	err := scope(r.db.WithContext(ctx).
		Model(&domain.Page{}).
		Select(pageSummaryColumns).
		Preload("CreatedBy").
		Preload("UpdatedBy")).
		Order("updated_at desc").
		Find(&pages).Error

	if err != nil {
		return []viewmodels.PageSummary{}, err
	}

	summaries := make([]viewmodels.PageSummary, 0, len(pages))
	for _, page := range pages {
		summaries = append(summaries, viewmodels.PageSummary{
			ID:          page.ID,
			CreatedAt:   page.CreatedAt,
			UpdatedAt:   page.UpdatedAt,
			Title:       page.Title,
			TeamID:      page.TeamID,
			CreatedByID: page.CreatedByID,
			CreatedBy:   page.CreatedBy,
			UpdatedByID: page.UpdatedByID,
			UpdatedBy:   page.UpdatedBy,
		})
	}

	return summaries, nil
}

func (r *PageRepo) getPageByIDWithAuthors(ctx context.Context, id uuid.UUID) (domain.Page, error) {
	page, err := gorm.G[domain.Page](r.db).
		Preload("CreatedBy", nil).
		Preload("UpdatedBy", nil).
		Where("id = ?", id).
		First(ctx)
	if err != nil {
		return domain.Page{}, err
	}

	return page, nil
}
