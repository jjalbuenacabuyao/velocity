package database

import (
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"gorm.io/gorm"
)

// Migrate creates or updates the schema. Every domain model must be listed here
// or its table is never created.
func Migrate(db *gorm.DB) error {
	if err := db.AutoMigrate(
		&domain.User{},
		&domain.Workspace{},
		&domain.WorkspaceUser{},
		&domain.PriorityLevel{},
		&domain.Project{},
		&domain.SprintStatus{},
		&domain.Sprint{},
		&domain.Status{},
		&domain.Tag{},
		&domain.Team{},
		&domain.TeamUser{},
		&domain.Page{},
		&domain.Issue{},
		&domain.IssueKeyCounter{},
		&domain.IssueAttachment{},
		&domain.Activity{},
		&domain.Comment{},
		&domain.CommentAttachment{},
		&domain.View{},
		&domain.IssueSubscriber{},
		&domain.Notification{},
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
