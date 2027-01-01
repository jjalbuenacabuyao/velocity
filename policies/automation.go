package policies

import (
	"context"

	"go.laravel.com/auth"

	"app/models"
)

// ViewAutomation lets those who see the team see its automations. A personal one
// is its owner's alone: anyone else, admins included, gets a 404.
func ViewAutomation(workspace *models.Workspace, automation *models.Automation) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		if !automation.IsVisibleTo(user) {
			return auth.DenyAsNotFound()
		}

		return ViewTeam(workspace, &models.Team{ID: automation.TeamID})(ctx, user)
	}
}

// ManageAutomation covers changing, testing and deleting an automation.
func ManageAutomation(workspace *models.Workspace, automation *models.Automation) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		if !automation.IsVisibleTo(user) {
			return auth.DenyAsNotFound()
		}

		return AddAutomation(workspace, &models.Team{ID: automation.TeamID}, automation.Personal)(ctx, user)
	}
}

// AddAutomation leaves a team's automations to its leads and the workspace's
// admins. Anyone in the team may have personal ones.
func AddAutomation(workspace *models.Workspace, team *models.Team, personal bool) auth.Ability[models.User] {
	if personal {
		return ViewTeam(workspace, team)
	}

	return ManageTeam(workspace, team)
}
