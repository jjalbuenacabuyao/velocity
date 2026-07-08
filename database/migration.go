package database

import (
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func runMigration(db *gorm.DB) error {
	if err := db.SetupJoinTable(&models.Workspace{}, "Members", &models.WorkspaceUser{}); err != nil {
		return err
	}

	if err := db.AutoMigrate(
		&models.User{},
		&models.Workspace{},
		&models.PriorityLevel{},
		&models.Project{},
		&models.SprintStatus{},
		&models.Sprint{},
		&models.Status{},
		&models.Tag{},
		&models.Team{},
		&models.Issue{},
		&models.Activity{},
		&models.Comment{},
		&models.View{},
		&models.IssueSubscriber{},
		&models.Notification{},
	); err != nil {
		return err
	}

	// Backfill: existing teams predate the leader column; make each team's
	// creator its leader so no team is left leaderless. Idempotent.
	if err := db.Exec(
		`UPDATE teams SET leader_id = created_by_id WHERE leader_id IS NULL`,
	).Error; err != nil {
		return err
	}

	return nil
}
