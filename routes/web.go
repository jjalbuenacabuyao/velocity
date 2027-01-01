package routes

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/middleware"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/features"
	"app/handlers/activities"
	"app/handlers/attachments"
	"app/handlers/automationruns"
	"app/handlers/automations"
	"app/handlers/chat"
	"app/handlers/comments"
	"app/handlers/currentuser"
	"app/handlers/customfields"
	"app/handlers/dependencies"
	"app/handlers/emailchanges"
	"app/handlers/favorites"
	"app/handlers/invitations"
	"app/handlers/issuelists"
	"app/handlers/issues"
	"app/handlers/issuetemplates"
	"app/handlers/members"
	"app/handlers/mentionables"
	"app/handlers/myfeatures"
	"app/handlers/myteamroles"
	"app/handlers/myteams"
	"app/handlers/myviews"
	"app/handlers/myworkspaces"
	"app/handlers/notifications"
	"app/handlers/pages"
	"app/handlers/pageversions"
	"app/handlers/passwordresetlinks"
	"app/handlers/passwordresets"
	"app/handlers/passwords"
	"app/handlers/prioritylevels"
	"app/handlers/projectmilestones"
	"app/handlers/projects"
	"app/handlers/projectupdates"
	"app/handlers/registrations"
	"app/handlers/relatedissues"
	"app/handlers/reports"
	"app/handlers/roadmaps"
	"app/handlers/scrumseries"
	"app/handlers/scrumsheets"
	"app/handlers/scrumtasks"
	"app/handlers/search"
	"app/handlers/sessions"
	"app/handlers/spa"
	"app/handlers/sprints"
	"app/handlers/sprintstatuses"
	"app/handlers/statuses"
	"app/handlers/subscriptions"
	"app/handlers/tags"
	"app/handlers/teaminvitations"
	"app/handlers/teamissues"
	"app/handlers/teammembers"
	"app/handlers/teampages"
	"app/handlers/teamprojects"
	"app/handlers/teams"
	"app/handlers/teamviews"
	"app/handlers/thumbnails"
	"app/handlers/timespent"
	"app/handlers/trash"
	"app/handlers/uploads"
	"app/handlers/workspaceinvitations"
	"app/handlers/workspaces"
)

// chatLimit keeps one person from using up the model's allowance.
var chatLimit = middleware.ThrottlePerMinute(10).WithBucket("chat")

var assistant = middleware.RequireFeature(features.Assistant).Otherwise(func(*web.Request) *web.Response {
	return web.Abortf(http.StatusForbidden, "The assistant isn't turned on for your account.")
})

// openInvitation limits how fast anyone can try tokens.
var openInvitation = middleware.ThrottlePerMinute(30).WithBucket("invitation")

var passwordReset = middleware.ThrottlePerMinute(10).WithBucket("password-reset")

// emailChange limits password guesses, and mail to addresses nobody has proven.
var emailChange = middleware.ThrottlePerMinute(10).WithBucket("email-change")

// passwordChange limits guesses at the current password.
var passwordChange = middleware.ThrottlePerMinute(10).WithBucket("password-change")

// Web holds the JSON API as well as the Angular fallback: only web routes get
// the session and CSRF protection that cookie sign-in needs.
func Web(route *routing.Router, cfg *config.Config) {
	api := route.Prefix("/api")

	api.Post("/register", registrations.Store).
		Middleware(middleware.ThrottlePerMinute(10).WithBucket("register"))
	api.Post("/login", sessions.Store)
	api.Post("/forgot-password", passwordresetlinks.Store).Middleware(passwordReset)
	api.Get("/reset-password/{token}", passwordresets.Show).Middleware(passwordReset)
	api.Post("/reset-password", passwordresets.Store).Middleware(passwordReset)
	api.Get("/invitations/{token}", invitations.Show).Middleware(openInvitation)

	api.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
		route.Post("/logout", sessions.Destroy)
		route.Post("/invitations/{token}/accept", invitations.Accept).Middleware(openInvitation)
		route.Get("/me", currentuser.Show)
		route.Patch("/me", currentuser.Update)
		route.Delete("/me", currentuser.Destroy)
		route.Put("/me/password", passwords.Update).Middleware(passwordChange)
		route.Post("/me/email-changes", emailchanges.Store).Middleware(emailChange)
		route.Get("/me/email-changes/{token}", emailchanges.Show).Middleware(emailChange)
		route.Put("/me/email-changes/{token}", emailchanges.Update).Middleware(emailChange)
		route.Post("/me/thumbnail", thumbnails.Store)
		route.Delete("/me/thumbnail", thumbnails.Destroy)
		route.Get("/users/{user}/thumbnail", thumbnails.Show)
		route.Get("/me/workspaces", myworkspaces.Index)
		route.Get("/me/teams", myteams.Index)
		route.Get("/me/team-roles", myteamroles.Index)
		route.Get("/me/features", myfeatures.Index)
		route.Get("/me/issues/list", issuelists.Mine)
		route.Get("/me/issues/summary", issuelists.MineSummary)
		route.Prefix("/me").Name("me.").Resource("views", routing.Resource{
			Index:     myviews.Index,
			Store:     myviews.Store,
			Update:    myviews.Update,
			Destroy:   myviews.Destroy,
			Parameter: "view",
		})

		route.Resource("workspaces", routing.Resource{
			Store:     workspaces.Store,
			Show:      workspaces.Show,
			Update:    workspaces.Update,
			Destroy:   workspaces.Destroy,
			Parameter: "workspace",
		})
		workspaceRoutes(route.Prefix("/workspaces/{workspace}"))
	})

	// Reset emails build their link from this route's name.
	route.Get("/reset-password/{token}", spa.Show).Name("password.reset")
	route.Fallback(spa.Show)
}

func workspaceRoutes(route *routing.Router) {
	route.Post("/chat", chat.Store).Middleware(assistant, chatLimit)
	route.Resource("members", routing.Resource{
		Index:     members.Index,
		Update:    members.Update,
		Destroy:   members.Destroy,
		Parameter: "user",
	})
	route.Resource("statuses", routing.Resource{
		Index:     statuses.Index,
		Store:     statuses.Store,
		Update:    statuses.Update,
		Destroy:   statuses.Destroy,
		Parameter: "status",
	})
	route.Get("/invitations", workspaceinvitations.Index)
	route.Post("/invitations", workspaceinvitations.Store)
	route.Post("/invitations/{invitation}/resend", workspaceinvitations.Resend)
	route.Delete("/invitations/{invitation}", workspaceinvitations.Destroy)
	route.Resource("sprint-statuses", routing.Resource{
		Index:     sprintstatuses.Index,
		Store:     sprintstatuses.Store,
		Update:    sprintstatuses.Update,
		Destroy:   sprintstatuses.Destroy,
		Parameter: "sprintStatus",
	})
	route.Resource("priority-levels", routing.Resource{
		Index:     prioritylevels.Index,
		Store:     prioritylevels.Store,
		Update:    prioritylevels.Update,
		Destroy:   prioritylevels.Destroy,
		Parameter: "priorityLevel",
	})
	route.Resource("tags", routing.Resource{
		Index:     tags.Index,
		Store:     tags.Store,
		Update:    tags.Update,
		Destroy:   tags.Destroy,
		Parameter: "tag",
	})
	route.Resource("custom-fields", routing.Resource{
		Index:     customfields.Index,
		Store:     customfields.Store,
		Update:    customfields.Update,
		Destroy:   customfields.Destroy,
		Parameter: "customField",
	})
	route.Resource("issue-templates", routing.Resource{
		Index:     issuetemplates.Index,
		Store:     issuetemplates.Store,
		Update:    issuetemplates.Update,
		Destroy:   issuetemplates.Destroy,
		Parameter: "issueTemplate",
	})
	route.Get("/notifications", notifications.Index)
	route.Patch("/notifications/read-all", notifications.ReadAll)
	route.Patch("/notifications/{notification}/read", notifications.Read)
	route.Get("/search", search.Index)
	favoriteRoutes(route)
	route.Resource("scrumsheets", routing.Resource{
		Index:     scrumsheets.Index,
		Show:      scrumsheets.Show,
		Parameter: "user",
	})
	route.Resource("scrum-tasks", routing.Resource{
		Store:     scrumtasks.Store,
		Update:    scrumtasks.Update,
		Destroy:   scrumtasks.Destroy,
		Parameter: "scrumTask",
	})
	route.Post("/scrum-series", scrumseries.Store)
	route.Patch("/scrum-series/{series}/days/{date}", scrumseries.UpdateDay)
	route.Delete("/scrum-series/{series}/days/{date}", scrumseries.DestroyDay)
	route.Patch("/scrum-series/{series}/from/{date}", scrumseries.UpdateFrom)
	route.Delete("/scrum-series/{series}/from/{date}", scrumseries.DestroyFrom)
	route.Resource("pages", routing.Resource{
		Index:     pages.Index,
		Store:     pages.Store,
		Show:      pages.Show,
		Update:    pages.Update,
		Destroy:   pages.Destroy,
		Parameter: "page",
	})
	route.Put("/pages/{page}/editors", pages.UpdateEditors)
	route.Get("/trash", trash.Index)
	route.Post("/trash/{item}/restore", trash.Restore)
	route.Delete("/trash/{item}", trash.Destroy)
	route.Get("/pages/{page}/versions", pageversions.Index)
	route.Get("/pages/{page}/versions/{version}", pageversions.Show)
	route.Post("/pages/{page}/versions/{version}/restore", pageversions.Restore)
	route.Resource("teams", routing.Resource{
		Index:     teams.Index,
		Store:     teams.Store,
		Show:      teams.Show,
		Update:    teams.Update,
		Destroy:   teams.Destroy,
		Parameter: "team",
	})
	teamRoutes(route.Prefix("/teams/{team}").Name("teams."))
	route.Resource("projects", routing.Resource{
		Index:     projects.Index,
		Store:     projects.Store,
		Show:      projects.Show,
		Update:    projects.Update,
		Destroy:   projects.Destroy,
		Parameter: "project",
	})
	projectRoutes(route.Prefix("/projects/{project}").Name("projects."))
	route.Get("/milestones", projectmilestones.All)
	route.Get("/roadmap", roadmaps.Show)
	route.Resource("issues", routing.Resource{
		Index:     issues.Index,
		Store:     issues.Store,
		Show:      issues.Show,
		Update:    issues.Update,
		Destroy:   issues.Destroy,
		Parameter: "issue",
	})
	issueRoutes(route.Prefix("/issues/{issue}").Name("issues."))
	sprintRoutes(route.Prefix("/sprints/{sprint}").Name("sprints."))
	route.Resource("automations", routing.Resource{
		Index:     automations.Index,
		Store:     automations.Store,
		Show:      automations.Show,
		Update:    automations.Update,
		Destroy:   automations.Destroy,
		Parameter: "automation",
	})
	route.Get("/automations/{automation}/runs", automationruns.Index)
	route.Post("/automations/{automation}/runs", automationruns.Store)
}

func favoriteRoutes(route *routing.Router) {
	route.Get("/favorites", favorites.Index)
	for _, item := range []string{
		"/issues/{issue}",
		"/pages/{page}",
		"/projects/{project}",
		"/sprints/{sprint}",
		"/teams/{team}",
	} {
		route.Post(item+"/favorite", favorites.Store)
		route.Delete(item+"/favorite", favorites.Destroy)
	}
}

func projectRoutes(route *routing.Router) {
	route.Get("/issues", projects.Issues)
	route.Get("/issues/list", issuelists.Project)
	route.Get("/issues/summary", issuelists.ProjectSummary)
	route.Resource("milestones", routing.Resource{
		Index:     projectmilestones.Index,
		Store:     projectmilestones.Store,
		Update:    projectmilestones.Update,
		Destroy:   projectmilestones.Destroy,
		Parameter: "milestone",
	})
	route.Resource("updates", routing.Resource{
		Index:     projectupdates.Index,
		Store:     projectupdates.Store,
		Update:    projectupdates.Update,
		Destroy:   projectupdates.Destroy,
		Parameter: "update",
	})
}

func issueRoutes(route *routing.Router) {
	route.Get("/sub-issues", relatedissues.SubIssues)
	route.Get("/blocked-by", relatedissues.BlockedBy)
	route.Get("/blocking", relatedissues.Blocking)
	route.Get("/duplicate-of", relatedissues.DuplicateOf)
	route.Get("/duplicates", relatedissues.Duplicates)
	route.Patch("/dependencies", dependencies.Update)
	route.Get("/time-spent", timespent.Show)
	threadRoutes(route)
}

// sprintRoutes is what a sprint's page reads. Changing and deleting the sprint
// is under its team.
func sprintRoutes(route *routing.Router) {
	route.Get("/issues", sprints.Issues)
	route.Get("/report", reports.Sprint)
	threadRoutes(route)
}

// threadRoutes registers what issues and sprints both have.
func threadRoutes(route *routing.Router) {
	route.Get("/activities", activities.Index)
	route.Get("/mentionables", mentionables.Index)
	route.Get("/subscription", subscriptions.Show)
	route.Post("/subscription", subscriptions.Store)
	route.Delete("/subscription", subscriptions.Destroy)
	route.Resource("comments", routing.Resource{
		Index:     comments.Index,
		Store:     comments.Store,
		Update:    comments.Update,
		Destroy:   comments.Destroy,
		Parameter: "comment",
	})
	route.Resource("attachments", routing.Resource{
		Index:     attachments.Index,
		Store:     attachments.Store,
		Destroy:   attachments.Destroy,
		Parameter: "attachment",
	})
	route.Get("/attachments/{attachment}/file", attachments.Show)
	route.Resource("uploads", routing.Resource{
		Store:     uploads.Store,
		Show:      uploads.Show,
		Update:    uploads.Update,
		Destroy:   uploads.Destroy,
		Parameter: "upload",
	})
}

// teamRoutes registers what lives inside one team. Its names are prefixed, so
// that "members" here doesn't collide with the workspace's members.
func teamRoutes(route *routing.Router) {
	route.Resource("members", routing.Resource{
		Index:     teammembers.Index,
		Destroy:   teammembers.Destroy,
		Parameter: "user",
	})
	route.Patch("/members/{user}/role", teammembers.Update).Name("members.update")
	route.Resource("pages", routing.Resource{
		Index:     teampages.Index,
		Store:     teampages.Store,
		Parameter: "page",
	})
	route.Get("/mentionables", mentionables.Team)
	route.Get("/invitations", teaminvitations.Index)
	route.Post("/invitations", teaminvitations.Store)
	route.Post("/invitations/{invitation}/resend", teaminvitations.Resend)
	route.Delete("/invitations/{invitation}", teaminvitations.Destroy)
	route.Get("/issues", teamissues.Index)
	route.Patch("/issues", teamissues.Update).Name("issues.update")
	route.Get("/issues/list", issuelists.Team)
	route.Get("/issues/summary", issuelists.TeamSummary)
	route.Get("/projects", teamprojects.Index)
	route.Get("/projects/progress", teamprojects.Progress)
	route.Get("/reports", reports.Team)
	route.Get("/sprints/progress", sprints.Progress)
	route.Resource("sprints", routing.Resource{
		Index:     sprints.Index,
		Store:     sprints.Store,
		Update:    sprints.Update,
		Destroy:   sprints.Destroy,
		Parameter: "sprint",
	})
	route.Post("/sprints/{sprint}/finish", sprints.Finish).Name("sprints.finish")
	route.Resource("views", routing.Resource{
		Index:     teamviews.Index,
		Store:     teamviews.Store,
		Update:    teamviews.Update,
		Destroy:   teamviews.Destroy,
		Parameter: "view",
	})
}
