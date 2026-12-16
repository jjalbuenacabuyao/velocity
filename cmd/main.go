package main

import (
	"fmt"
	"log/slog"
	"os"

	"github.com/jjalbuenacabuyao/velocity/internal/config"
	"github.com/jjalbuenacabuyao/velocity/internal/database"
	transport "github.com/jjalbuenacabuyao/velocity/internal/transport/http"
	"github.com/jjalbuenacabuyao/velocity/internal/utils"
)

func main() {
	if err := run(); err != nil {
		slog.Error("server stopped", "err", err)
		os.Exit(1)
	}
}

func run() error {
	// .env has to be read first: the logger takes its level and format from it.
	config.LoadDotEnv()
	utils.InitLogger()

	cfg, err := config.Load()
	if err != nil {
		return err
	}

	db, err := database.Connect(cfg.DatabaseDSN, cfg.DBMaxOpenConns, cfg.DBMaxIdleConns)
	if err != nil {
		return fmt.Errorf("connect to database: %w", err)
	}

	if err := database.Migrate(db); err != nil {
		return fmt.Errorf("migrate database: %w", err)
	}

	return transport.NewRouter(cfg, db).Run()
}
