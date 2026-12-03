package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
	viewmodels "github.com/jjalbuenacabuyao/velocity/view-models"
	"gorm.io/gorm"
)

// Every column except content — list responses never carry the document body.
var pageSummaryColumns = []string{
	"id", "created_at", "updated_at", "title", "team_id",
	"created_by_id", "updated_by_id",
}

func GetPageByID(ctx context.Context, id uuid.UUID) (models.Page, error) {
	return getPageByIDWithAuthors(ctx, id)
}

func GetWorkspacePages(ctx context.Context, wID uuid.UUID) ([]viewmodels.PageSummary, error) {
	return findPageSummaries(ctx, func(db *gorm.DB) *gorm.DB {
		return db.Where("workspace_id = ? AND team_id IS NULL", wID)
	})
}

func GetTeamPages(ctx context.Context, teamID uuid.UUID) ([]viewmodels.PageSummary, error) {
	return findPageSummaries(ctx, func(db *gorm.DB) *gorm.DB {
		return db.Where("team_id = ?", teamID)
	})
}

func CreatePage(ctx context.Context, page models.Page) (models.Page, error) {
	if err := gorm.G[models.Page](database.DB).Create(ctx, &page); err != nil {
		return models.Page{}, err
	}

	return getPageByIDWithAuthors(ctx, page.ID)
}

func UpdatePage(ctx context.Context, pageID uuid.UUID, updates map[string]any) (models.Page, error) {
	result := database.DB.
		WithContext(ctx).
		Model(&models.Page{}).
		Where("id = ?", pageID).
		Updates(updates)

	if result.Error != nil {
		return models.Page{}, result.Error
	}

	if result.RowsAffected == 0 {
		return models.Page{}, gorm.ErrRecordNotFound
	}

	return getPageByIDWithAuthors(ctx, pageID)
}

func DeletePage(ctx context.Context, page models.Page) error {
	result := database.DB.WithContext(ctx).Delete(&page)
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
func findPageSummaries(ctx context.Context, scope func(*gorm.DB) *gorm.DB) ([]viewmodels.PageSummary, error) {
	var pages []models.Page

	err := scope(database.DB.WithContext(ctx).
		Model(&models.Page{}).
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

func getPageByIDWithAuthors(ctx context.Context, id uuid.UUID) (models.Page, error) {
	page, err := gorm.G[models.Page](database.DB).
		Preload("CreatedBy", nil).
		Preload("UpdatedBy", nil).
		Where("id = ?", id).
		First(ctx)
	if err != nil {
		return models.Page{}, err
	}

	return page, nil
}
