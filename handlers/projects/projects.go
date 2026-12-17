// Package projects is a workspace's projects. Every member of the workspace can
// see them; a team's leads and the workspace's admins manage the team's.
package projects

import (
	"context"
	"net/http"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

type StoreProject struct {
	Name            string     `json:"name"`
	Description     string     `json:"description"`
	TeamID          uuid.UUID  `json:"teamId"`
	StartDate       *string    `json:"startDate"`
	DueDate         *string    `json:"dueDate"`
	PriorityLevelID *uuid.UUID `json:"priorityLevelId"`
}

func (f *StoreProject) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Required, rule.Max(20000)),
		rule.Field(&f.TeamID, rule.Required),
	)
}

// UpdateProject changes only the fields the request sends.
type UpdateProject struct {
	Name            validation.Sometimes[string]     `json:"name"`
	Description     validation.Sometimes[string]     `json:"description"`
	TeamID          validation.Sometimes[uuid.UUID]  `json:"teamId"`
	StartDate       validation.Sometimes[*string]    `json:"startDate"`
	DueDate         validation.Sometimes[*string]    `json:"dueDate"`
	PriorityLevelID validation.Sometimes[*uuid.UUID] `json:"priorityLevelId"`
}

func (f *UpdateProject) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Required, rule.Max(20000)),
	)
}

// Index lists the workspace's projects, oldest first.
func Index(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	projects, err := model.Related[models.Project](&workspace, "projects").
		OrderBy("created_at").OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}
	if err := withTeams(r, &workspace, projects); err != nil {
		return web.Fail(err)
	}

	return web.JSON(projects)
}

func Show(r *web.Request) *web.Response {
	workspace, project, err := access.Project(r)
	if err != nil {
		return web.Fail(err)
	}

	return describe(r, &workspace, project, web.JSON)
}

func Store(r *web.Request) *web.Response {
	workspace, err := access.Workspace(r, policies.ViewWorkspace)
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreProject]()
	if err != nil {
		return web.Fail(err)
	}

	project := models.Project{
		WorkspaceID: workspace.ID,
		CreatedByID: &r.User[models.User]().ID,
		Name:        form.Name,
		Description: models.SanitizeDescription(form.Description),
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		team, err := manageable(ctx, &workspace, form.TeamID)
		if err != nil {
			return err
		}
		project.TeamID = team.ID

		if form.PriorityLevelID != nil {
			if err := checkPriority(ctx, &workspace, *form.PriorityLevelID); err != nil {
				return err
			}
			project.PriorityLevelID = form.PriorityLevelID
		}

		var startOK, dueOK bool
		project.StartDate, startOK = models.ParseDate(form.StartDate)
		project.DueDate, dueOK = models.ParseDate(form.DueDate)
		if !startOK || !dueOK {
			return invalid("date")
		}

		return model.Create(ctx, &project)
	})
	if err != nil {
		return web.Fail(err)
	}

	return describe(r, &workspace, project, web.Created)
}

func Update(r *web.Request) *web.Response {
	workspace, project, err := access.Project(r)
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, policies.ManageProject(&workspace, &project)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateProject]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		// Read it again now that nothing else can change it.
		project, err = model.Related[models.Project](&workspace, "projects").Find(ctx, project.ID)
		if err != nil {
			return err
		}
		if err := auth.Authorize(ctx, policies.ManageProject(&workspace, &project)); err != nil {
			return err
		}

		return apply(ctx, &workspace, &project, user, form)
	})
	if db.IsNotFound(err) {
		return web.Abort(http.StatusNotFound)
	}
	if err != nil {
		return web.Fail(err)
	}

	return describe(r, &workspace, project, web.JSON)
}

// Destroy removes the project. Its issues stay, in no project.
func Destroy(r *web.Request) *web.Response {
	workspace, project, err := access.Project(r)
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, policies.ManageProject(&workspace, &project)); err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := workspace.Lock(ctx); err != nil {
			return err
		}

		return model.Delete(ctx, &project)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

// Issues lists every top-level issue of the project that the user may see.
func Issues(r *web.Request) *web.Response {
	workspace, project, err := access.Project(r)
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	role, err := workspace.RoleOf(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}
	visibility, err := workspace.VisibilityFor(r, user, role)
	if err != nil {
		return web.Fail(err)
	}

	issues, err := visibility.Scope(db.Table("issues").
		WhereEq("issues.project_id", project.ID).
		WhereNull("issues.parent_issue_id")).
		OrderBy("issues.created_at").
		OrderBy("issues.id").
		Get[models.Issue](r)
	if err != nil {
		return web.Fail(err)
	}

	described, err := models.DescribeIssues(r, issues)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(described)
}

// apply writes the request's changes to the project.
func apply(ctx context.Context, workspace *models.Workspace, project *models.Project, user *models.User, form UpdateProject) error {
	values := db.Values{}

	moved := false
	if teamID, ok := form.TeamID.Get(); ok && teamID != project.TeamID {
		team, err := manageable(ctx, workspace, teamID)
		if err != nil {
			return err
		}
		values["team_id"] = team.ID
		moved = true
	}

	if name, ok := form.Name.Get(); ok {
		values["name"] = name
	}
	if description, ok := form.Description.Get(); ok {
		values["description"] = models.SanitizeDescription(description)
	}
	if priorityID, ok := form.PriorityLevelID.Get(); ok {
		if priorityID != nil {
			if err := checkPriority(ctx, workspace, *priorityID); err != nil {
				return err
			}
		}
		values["priority_level_id"] = priorityID
	}
	if value, ok := form.StartDate.Get(); ok {
		date, valid := models.ParseDate(value)
		if !valid {
			return invalid("date")
		}
		values["start_date"] = date
	}
	if value, ok := form.DueDate.Get(); ok {
		date, valid := models.ParseDate(value)
		if !valid {
			return invalid("date")
		}
		values["due_date"] = date
	}

	if len(values) == 0 {
		return nil
	}
	if err := model.Update(ctx, project, values); err != nil {
		return err
	}
	if moved {
		return project.TakeFromOtherTeams(ctx, user.ID)
	}

	return nil
}

// manageable finds the workspace's team that a project is to go in, which the
// user must lead unless they're an admin.
func manageable(ctx context.Context, workspace *models.Workspace, id uuid.UUID) (models.Team, error) {
	team, err := model.Related[models.Team](workspace, "teams").Find(ctx, id)
	if db.IsNotFound(err) {
		return team, invalid("team")
	}
	if err != nil {
		return team, err
	}

	return team, auth.Authorize(ctx, policies.ManageTeam(workspace, &team))
}

func checkPriority(ctx context.Context, workspace *models.Workspace, id uuid.UUID) error {
	_, err := model.Related[models.PriorityLevel](workspace, "priority_levels").Find(ctx, id)
	if db.IsNotFound(err) {
		return invalid("priority")
	}

	return err
}

func invalid(what string) error {
	return web.Errorf(http.StatusBadRequest, "Invalid %s", what)
}

// withTeams adds the teams the user may see to the projects.
func withTeams(r *web.Request, workspace *models.Workspace, projects []models.Project) error {
	user := r.User[models.User]()
	role, err := workspace.RoleOf(r, user.ID)
	if err != nil {
		return err
	}

	return workspace.WithTeams(r, user, role, projects)
}

// describe answers with one project and its team.
func describe(r *web.Request, workspace *models.Workspace, project models.Project, respond func(any) *web.Response) *web.Response {
	projects := []models.Project{project}
	if err := withTeams(r, workspace, projects); err != nil {
		return web.Fail(err)
	}

	return respond(projects[0])
}
