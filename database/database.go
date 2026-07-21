package database

import (
	"fmt"
	"os"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

var DB *gorm.DB

func InitDB() error {
  dsn, err := loadDsn()
  if err != nil {
    return err
  }

  DB, err = gorm.Open(postgres.New(postgres.Config{
    DSN:                  dsn,
    PreferSimpleProtocol: true,
  }), &gorm.Config{})
  if err != nil {
    return err
  }

  err = runMigration(DB)
  if err != nil {
    return err
  }

  return nil
}

func loadDsn() (string, error) {
  HOST := os.Getenv("HOST")
  USER := os.Getenv("DB_USER")
  PASSWORD := os.Getenv("PASSWORD")
  DBNAME := os.Getenv("DBNAME")
  PORT := os.Getenv("DB_PORT")
  SSLMODE := os.Getenv("SSLMODE")
  TIMEZONE := os.Getenv("TIMEZONE")

  dsn := fmt.Sprintf("host=%s user=%s password=%s dbname=%s port=%s sslmode=%s TimeZone=%s", HOST, USER, PASSWORD, DBNAME, PORT, SSLMODE, TIMEZONE)
  return dsn, nil
}