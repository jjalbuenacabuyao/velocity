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
		&models.Page{},
		&models.Issue{},
		&models.IssueKeyCounter{},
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

// createIssueIndexes adds the issue indexes that GORM struct tags can't
// express: the issue-list sort indexes, and the reverse direction of the
// many2many join tables, whose primary keys only cover lookups from the issue
// side.
func createIssueIndexes(db *gorm.DB) error {
	stmts := []string{
		`CREATE INDEX IF NOT EXISTS idx_issues_order_c ON issues ("order" COLLATE "C")`,
		`CREATE INDEX IF NOT EXISTS idx_issues_created_at ON issues (created_at)`,
		`CREATE INDEX IF NOT EXISTS idx_issues_updated_at ON issues (updated_at)`,
		`CREATE INDEX IF NOT EXISTS idx_issue_tag_tag_issue ON issue_tag (tag_id, issue_id)`,
		`CREATE INDEX IF NOT EXISTS idx_issue_blocker_blocked_by_issue ON issue_blocker (blocked_by_issue_id, issue_id)`,
	}
	for _, stmt := range stmts {
		if err := db.Exec(stmt).Error; err != nil {
			return err
		}
	}

	return nil
}
