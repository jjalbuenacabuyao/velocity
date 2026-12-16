// Package database opens the Postgres connection and migrates its schema.
package database

import (
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

// Connect opens the database with a bounded connection pool.
func Connect(dsn string, maxOpenConns, maxIdleConns int) (*gorm.DB, error) {
	db, err := gorm.Open(postgres.New(postgres.Config{
		DSN:                  dsn,
		PreferSimpleProtocol: true,
	}), &gorm.Config{})
	if err != nil {
		return nil, err
	}

	if err := configurePool(db, maxOpenConns, maxIdleConns); err != nil {
		return nil, err
	}

	return db, nil
}

// configurePool bounds the connection pool. database/sql's defaults are an
// unlimited number of open connections and only 2 idle ones, so a burst opens
// connections until Postgres (or the Supabase pooler) refuses them, then closes
// almost all of them again and pays the TLS + auth handshake on the next one.
func configurePool(db *gorm.DB, maxOpenConns, maxIdleConns int) error {
	sqlDB, err := db.DB()
	if err != nil {
		return err
	}

	sqlDB.SetMaxOpenConns(maxOpenConns)
	sqlDB.SetMaxIdleConns(maxIdleConns)
	// Recycle connections periodically so a pooler/failover change or a
	// server-side idle timeout never leaves us holding a dead one for long.
	sqlDB.SetConnMaxLifetime(30 * time.Minute)
	sqlDB.SetConnMaxIdleTime(5 * time.Minute)

	return nil
}
