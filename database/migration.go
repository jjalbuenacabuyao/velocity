package database

import (
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func runMigration(db *gorm.DB) error {
	if err := db.AutoMigrate(
		&models.User{},
		&models.Workspace{},
		&models.WorkspaceUser{},
		&models.PriorityLevel{},
		&models.Project{},
		&models.SprintStatus{},
		&models.Sprint{},
		&models.Status{},
		&models.Tag{},
		&models.Team{},
		&models.TeamUser{},
		&models.Issue{},
		&models.Activity{},
		&models.Comment{},
		&models.CommentAttachment{},
		&models.View{},
		&models.IssueSubscriber{},
		&models.Notification{},
	); err != nil {
		return err
	}

	if err := createIssueIndexes(db); err != nil {
		return err
	}

	return runDataMigrations(db)
}

// runDataMigrations applies one-off data fixes that AutoMigrate can't express.
// Each one is claimed through runOnce so it survives restarts unchanged.
func runDataMigrations(db *gorm.DB) error {
	// SprintStatusTypePlanning was inserted at 1, shifting Active (1 -> 2) and
	// Done (2 -> 3). Rows written before that read one step too low.
	return runOnce(db, "2026-07-26-sprint-status-type-insert-planning", func(tx *gorm.DB) error {
		return tx.Exec(
			`UPDATE sprint_statuses SET sprint_status_type = sprint_status_type + 1 WHERE sprint_status_type >= ?`,
			models.SprintStatusTypePlanning,
		).Error
	})
}

// runOnce executes fn only the first time it is called with a given id, across
// every process that shares the database. Claiming the id and running the work
// happen in one transaction, so two instances booting together can't both apply
// it — the loser blocks on the insert, then sees no rows affected and skips.
func runOnce(db *gorm.DB, id string, fn func(tx *gorm.DB) error) error {
	if err := db.Exec(
		`CREATE TABLE IF NOT EXISTS schema_migrations (
			id text PRIMARY KEY,
			applied_at timestamptz NOT NULL DEFAULT now()
		)`,
	).Error; err != nil {
		return err
	}

	return db.Transaction(func(tx *gorm.DB) error {
		claim := tx.Exec(`INSERT INTO schema_migrations (id) VALUES (?) ON CONFLICT DO NOTHING`, id)
		if claim.Error != nil {
			return claim.Error
		}
		if claim.RowsAffected == 0 {
			return nil
		}

		return fn(tx)
	})
}

// createIssueIndexes adds the issue-list indexes that GORM struct tags can't
// express.
func createIssueIndexes(db *gorm.DB) error {
	stmts := []string{
		`CREATE INDEX IF NOT EXISTS idx_issues_order_c ON issues ("order" COLLATE "C")`,
		`CREATE INDEX IF NOT EXISTS idx_issues_created_at ON issues (created_at)`,
		`CREATE INDEX IF NOT EXISTS idx_issues_updated_at ON issues (updated_at)`,
	}
	for _, stmt := range stmts {
		if err := db.Exec(stmt).Error; err != nil {
			return err
		}
	}

	return nil
}
