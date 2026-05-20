package database

import (
	"github.com/jjalbuenacabuyao/velocity/models"
	"gorm.io/gorm"
)

func runMigration(db *gorm.DB) error {
  return db.AutoMigrate(
    &models.User{},
    &models.Issue{},
  )
}