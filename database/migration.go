package database

import (
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func runMigration(db *gorm.DB) error {
	return db.AutoMigrate(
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
	)
}
