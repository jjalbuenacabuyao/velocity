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
		&models.View{},
		&models.IssueSubscriber{},
		&models.Notification{},
	); err != nil {
		return err
	}

	return nil
}
