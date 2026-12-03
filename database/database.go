package database

import (
	"fmt"
	"os"
	"time"

	"github.com/jjalbuenacabuyao/velocity/utils"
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

  if err := configurePool(DB); err != nil {
    return err
  }

  err = runMigration(DB)
  if err != nil {
    return err
  }

  return nil
}

// configurePool bounds the connection pool. database/sql's defaults are an
// unlimited number of open connections and only 2 idle ones, so a burst opens
// connections until Postgres (or the Supabase pooler) refuses them, then closes
// almost all of them again and pays the TLS + auth handshake on the next one.
func configurePool(db *gorm.DB) error {
  sqlDB, err := db.DB()
  if err != nil {
    return err
  }

  maxOpen := utils.GetEnvInt("DB_MAX_OPEN_CONNS", 20)
  maxIdle := min(utils.GetEnvInt("DB_MAX_IDLE_CONNS", 10), maxOpen)

  sqlDB.SetMaxOpenConns(maxOpen)
  sqlDB.SetMaxIdleConns(maxIdle)
  // Recycle connections periodically so a pooler/failover change or a
  // server-side idle timeout never leaves us holding a dead one for long.
  sqlDB.SetConnMaxLifetime(30 * time.Minute)
  sqlDB.SetConnMaxIdleTime(5 * time.Minute)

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