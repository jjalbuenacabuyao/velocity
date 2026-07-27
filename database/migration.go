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
		&models.IssueAttachment{},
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

	return nil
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
