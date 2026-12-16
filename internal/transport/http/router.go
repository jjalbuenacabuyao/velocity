// Package transport wires the HTTP API: middleware, dependencies and routes.
package transport

import (
	"errors"
	"net/http"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/jjalbuenacabuyao/velocity/internal/config"
	"github.com/jjalbuenacabuyao/velocity/internal/helpers"
	"github.com/jjalbuenacabuyao/velocity/internal/realtime"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
	"github.com/jjalbuenacabuyao/velocity/internal/transport/http/handler"
	"github.com/jjalbuenacabuyao/velocity/internal/transport/http/middleware"
	"github.com/jjalbuenacabuyao/velocity/internal/utils"
	"gorm.io/gorm"
)

type Router struct {
	cfg config.Config
	db  *gorm.DB
	e   *gin.Engine
}

// NewRouter builds the engine with the middleware every request goes through.
func NewRouter(cfg config.Config, db *gorm.DB) *Router {
	e := gin.New()
	e.Use(middleware.RequestLogger(), gin.Recovery(), middleware.SecurityHeaders())
	e.SetTrustedProxies(nil)
	e.Use(middleware.BodyLimit(cfg.MaxBodyBytes))
	e.Use(cors.New(cors.Config{
		AllowOrigins:     cfg.TrustedOrigins,
		AllowMethods:     []string{"GET", "POST", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Authorization", "Content-Type"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	return &Router{
		cfg: cfg,
		db:  db,
		e:   e,
	}
}

// Run registers the routes and serves until the server fails.
func (r *Router) Run() error {
	r.registerRoutes()

	// Explicit timeouts guard the REST surface against slow-request (Slowloris)
	// attacks that Go's default zero-timeout server is exposed to. The realtime
	// WebSocket route is unaffected: gorilla/websocket hijacks the connection on
	// upgrade, after which these http.Server deadlines no longer apply (the hub's
	// writePump manages its own per-write deadlines).
	srv := &http.Server{
		Addr:              "0.0.0.0:" + r.cfg.Port,
		Handler:           r.e,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}

	return nil
}

func (r *Router) registerRoutes() {
	// repos
	activityRepo := repository.NewActivityRepo(r.db)
	commentAttachmentRepo := repository.NewCommentAttachmentRepo(r.db)
	commentRepo := repository.NewCommentRepo(r.db)
	issueAttachmentRepo := repository.NewIssueAttachmentRepo(r.db)
	issueRepo := repository.NewIssueRepo(r.db)
	issueSubscriberRepo := repository.NewIssueSubscriberRepo(r.db)
	notificationRepo := repository.NewNotificationRepo(r.db)
	pageRepo := repository.NewPageRepo(r.db)
	priorityLevelRepo := repository.NewPriorityLevelRepo(r.db)
	projectRepo := repository.NewProjectRepo(r.db)
	sprintRepo := repository.NewSprintRepo(r.db)
	sprintStatusRepo := repository.NewSprintStatusRepo(r.db)
	statusRepo := repository.NewStatusRepo(r.db)
	tagRepo := repository.NewTagRepo(r.db)
	teamMemberRepo := repository.NewTeamMemberRepo(r.db)
	teamRepo := repository.NewTeamRepo(r.db)
	userRepo := repository.NewUserRepo(r.db)
	viewRepo := repository.NewViewRepo(r.db)
	workspaceMemberRepo := repository.NewWorkspaceMemberRepo(r.db)
	workspaceRepo := repository.NewWorkspaceRepo(r.db)

	// services and helpers
	hub := realtime.NewHub()
	supabase := utils.NewSupabaseClient(r.cfg.SupabaseURL, r.cfg.SupabaseServiceRoleKey)
	permissions := helpers.NewPermissions(teamRepo, teamMemberRepo, workspaceMemberRepo)
	validator := helpers.NewValidator(helpers.ValidatorConfig{
		CommentRepo:       commentRepo,
		IssueRepo:         issueRepo,
		PageRepo:          pageRepo,
		PriorityLevelRepo: priorityLevelRepo,
		ProjectRepo:       projectRepo,
		SprintRepo:        sprintRepo,
		SprintStatusRepo:  sprintStatusRepo,
		StatusRepo:        statusRepo,
		TagRepo:           tagRepo,
		TeamRepo:          teamRepo,
		UserRepo:          userRepo,
		ViewRepo:          viewRepo,
		SupabaseURL:       r.cfg.SupabaseURL,
	})
	notifier := helpers.NewNotifier(issueSubscriberRepo, notificationRepo, hub)
	publisher := helpers.NewIssuePublisher(workspaceMemberRepo, teamMemberRepo, hub)

	// middleware
	access := middleware.NewAccess(userRepo, teamRepo, teamMemberRepo, workspaceMemberRepo)
	auth := middleware.SupabaseAuth(r.cfg.JWKSURL, r.cfg.JWTIssuer)
	rateLimit := middleware.RateLimit(r.cfg.RateLimitRPS, r.cfg.RateLimitBurst, middleware.RateLimitKeyByUserOrIP)
	admin := access.WorkspaceAdmin()
	manager := access.TeamManager()

	// handlers
	activityHandler := handler.NewActivityHandler(activityRepo, issueRepo, userRepo, permissions)
	commentHandler := handler.NewCommentHandler(commentAttachmentRepo, commentRepo, issueRepo, userRepo, validator, permissions, publisher, notifier)
	issueAttachmentHandler := handler.NewIssueAttachmentHandler(issueAttachmentRepo, issueRepo, userRepo, validator, permissions, publisher, supabase)
	issueDependencyHandler := handler.NewIssueDependencyHandler(activityRepo, issueRepo, userRepo, validator, permissions, publisher, notifier)
	issueHandler := handler.NewIssueHandler(activityRepo, issueRepo, issueSubscriberRepo, tagRepo, userRepo, validator, permissions, publisher, notifier, supabase)
	issueListHandler := handler.NewIssueListHandler(issueRepo, userRepo, validator, permissions)
	issueSubscriptionHandler := handler.NewIssueSubscriptionHandler(issueSubscriberRepo, userRepo, validator)
	myViewHandler := handler.NewMyViewHandler(userRepo, viewRepo, validator, permissions)
	notificationHandler := handler.NewNotificationHandler(notificationRepo, userRepo)
	pageHandler := handler.NewPageHandler(pageRepo, userRepo, validator, permissions, hub)
	priorityLevelHandler := handler.NewPriorityLevelHandler(priorityLevelRepo, userRepo, validator)
	projectHandler := handler.NewProjectHandler(projectRepo, userRepo, validator, permissions)
	realtimeHandler := handler.NewRealtimeHandler(hub, userRepo, r.cfg.TrustedOrigins)
	sprintHandler := handler.NewSprintHandler(sprintRepo, sprintStatusRepo, userRepo, validator, hub)
	sprintStatusHandler := handler.NewSprintStatusHandler(sprintStatusRepo, userRepo, validator)
	statusHandler := handler.NewStatusHandler(statusRepo, userRepo, validator)
	tagHandler := handler.NewTagHandler(tagRepo, userRepo, validator)
	teamHandler := handler.NewTeamHandler(teamMemberRepo, teamRepo, userRepo, workspaceMemberRepo, validator, permissions)
	teamMemberHandler := handler.NewTeamMemberHandler(teamMemberRepo, validator)
	userHandler := handler.NewUserHandler(userRepo, supabase)
	viewHandler := handler.NewViewHandler(userRepo, viewRepo, validator)
	workspaceHandler := handler.NewWorkspaceHandler(userRepo, workspaceMemberRepo, workspaceRepo)
	workspaceMemberHandler := handler.NewWorkspaceMemberHandler(userRepo, workspaceMemberRepo)

	// groups: every /api route requires a verified token
	api := r.e.Group("/api")
	api.Use(auth, rateLimit)
	me := api.Group("/me")
	workspaces := api.Group("/workspaces")
	workspace := workspaces.Group("/:workspaceID", access.WorkspaceMember())
	team := workspace.Group("/teams/:teamId", access.TeamMember())

	// handler register
	userHandler.Register(api)
	userHandler.RegisterMe(me)
	workspaceHandler.Register(workspaces, workspace, admin)
	workspaceHandler.RegisterMe(me)

	teamHandler.Register(workspace)
	teamHandler.RegisterTeam(team, manager, admin)
	teamHandler.RegisterMe(me)
	teamMemberHandler.RegisterTeam(team, manager)

	issueHandler.Register(workspace)
	issueHandler.RegisterTeam(team)
	issueListHandler.Register(workspace)
	issueListHandler.RegisterTeam(team)
	issueListHandler.RegisterMe(me)
	activityHandler.Register(workspace)
	commentHandler.Register(workspace)
	issueAttachmentHandler.Register(workspace)
	issueDependencyHandler.Register(workspace)
	issueSubscriptionHandler.Register(workspace)

	projectHandler.Register(workspace)
	projectHandler.RegisterTeam(team)
	sprintHandler.RegisterTeam(team, manager)
	viewHandler.RegisterTeam(team)
	myViewHandler.RegisterMe(me)
	pageHandler.Register(workspace)
	pageHandler.RegisterTeam(team)

	priorityLevelHandler.Register(workspace, admin)
	statusHandler.Register(workspace, admin)
	sprintStatusHandler.Register(workspace, admin)
	tagHandler.Register(workspace, admin)
	workspaceMemberHandler.Register(workspace, admin)
	notificationHandler.Register(workspace)
	realtimeHandler.Register(workspace)
}
