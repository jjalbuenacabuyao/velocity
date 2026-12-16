package helpers

import "github.com/jjalbuenacabuyao/velocity/internal/repository"

// Validator resolves the ids and uploads a request refers to, confirming they
// are real before a handler uses them. Its methods live in the per-resource
// helper files.
type Validator struct {
	commentRepo       *repository.CommentRepo
	issueRepo         *repository.IssueRepo
	pageRepo          *repository.PageRepo
	priorityLevelRepo *repository.PriorityLevelRepo
	projectRepo       *repository.ProjectRepo
	sprintRepo        *repository.SprintRepo
	sprintStatusRepo  *repository.SprintStatusRepo
	statusRepo        *repository.StatusRepo
	tagRepo           *repository.TagRepo
	teamRepo          *repository.TeamRepo
	userRepo          *repository.UserRepo
	viewRepo          *repository.ViewRepo
	// supabaseURL is the prefix every uploaded attachment URL must carry.
	supabaseURL string
}

// ValidatorConfig names NewValidator's dependencies, which are too many to pass
// by position.
type ValidatorConfig struct {
	CommentRepo       *repository.CommentRepo
	IssueRepo         *repository.IssueRepo
	PageRepo          *repository.PageRepo
	PriorityLevelRepo *repository.PriorityLevelRepo
	ProjectRepo       *repository.ProjectRepo
	SprintRepo        *repository.SprintRepo
	SprintStatusRepo  *repository.SprintStatusRepo
	StatusRepo        *repository.StatusRepo
	TagRepo           *repository.TagRepo
	TeamRepo          *repository.TeamRepo
	UserRepo          *repository.UserRepo
	ViewRepo          *repository.ViewRepo
	SupabaseURL       string
}

func NewValidator(cfg ValidatorConfig) *Validator {
	return &Validator{
		commentRepo:       cfg.CommentRepo,
		issueRepo:         cfg.IssueRepo,
		pageRepo:          cfg.PageRepo,
		priorityLevelRepo: cfg.PriorityLevelRepo,
		projectRepo:       cfg.ProjectRepo,
		sprintRepo:        cfg.SprintRepo,
		sprintStatusRepo:  cfg.SprintStatusRepo,
		statusRepo:        cfg.StatusRepo,
		tagRepo:           cfg.TagRepo,
		teamRepo:          cfg.TeamRepo,
		userRepo:          cfg.UserRepo,
		viewRepo:          cfg.ViewRepo,
		supabaseURL:       cfg.SupabaseURL,
	}
}
