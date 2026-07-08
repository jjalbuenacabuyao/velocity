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

	return nil
}
