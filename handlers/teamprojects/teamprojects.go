// Package teamprojects lists one team's projects.
package teamprojects

import (
	"uuid"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/handlers/access"
	"app/models"
	"app/policies"
)

func Index(r *web.Request) *web.Response {
	_, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	projects, err := of(r, &team)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(projects)
}

// Progress lists them with how far their issues have got.
func Progress(r *web.Request) *web.Response {
	_, team, err := access.Team(r, policies.ViewTeam)
	if err != nil {
		return web.Fail(err)
	}

	projects, err := of(r, &team)
	if err != nil {
		return web.Fail(err)
	}

	ids := make([]uuid.UUID, len(projects))
	for i, project := range projects {
		ids[i] = project.ID
	}
	progress, err := models.ProgressBy(r, "project_id", ids)
	if err != nil {
		return web.Fail(err)
	}

	result := make([]models.ProjectProgress, len(projects))
	for i, project := range projects {
		result[i] = models.ProjectProgress{Project: project, Progress: progress[project.ID]}
	}

	return web.JSON(result)
}

// of reads the team's projects, oldest first, each with the team.
func of(r *web.Request, team *models.Team) ([]models.Project, error) {
	projects, err := model.Related[models.Project](team, "projects").
		OrderBy("created_at").OrderBy("id").Get(r)
	for i := range projects {
		projects[i].Team = team
	}

	return projects, err
}
