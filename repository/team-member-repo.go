package repo

import (
	"context"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/database"
	"github.com/jjalbuenacabuyao/velocity/models"
)

// TeamMemberRow is a team member together with whether they are the team's
// leader (the User fields plus a computed is_leader).
type TeamMemberRow struct {
	models.User
	IsLeader bool `json:"isLeader"`
}

func GetTeamMembers(ctx context.Context, teamID uuid.UUID) ([]TeamMemberRow, error) {
	var members []TeamMemberRow

	err := database.DB.WithContext(ctx).
		Table("users").
		Select("users.*, (users.id = teams.leader_id) AS is_leader").
		Joins("JOIN team_user ON team_user.user_id = users.id").
		Joins("JOIN teams ON teams.id = team_user.team_id").
		Where("team_user.team_id = ?", teamID).
		Scan(&members).Error
	if err != nil {
		return []TeamMemberRow{}, err
	}

	return members, nil
}

func GetTeamMemberWithLeader(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) (TeamMemberRow, error) {
	var member TeamMemberRow

	err := database.DB.WithContext(ctx).
		Table("users").
		Select("users.*, (users.id = teams.leader_id) AS is_leader").
		Joins("JOIN team_user ON team_user.user_id = users.id").
		Joins("JOIN teams ON teams.id = team_user.team_id").
		Where("team_user.team_id = ? AND users.id = ?", teamID, userID).
		Scan(&member).Error
	if err != nil {
		return TeamMemberRow{}, err
	}

	return member, nil
}

func IsTeamMember(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) (bool, error) {
	var count int64

	err := database.DB.WithContext(ctx).
		Table("team_user").
		Where("team_id = ? AND user_id = ?", teamID, userID).
		Count(&count).Error
	if err != nil {
		return false, err
	}

	return count > 0, nil
}

func GetTeamLeaderID(ctx context.Context, teamID uuid.UUID) (*uuid.UUID, error) {
	var leaderID *uuid.UUID

	err := database.DB.WithContext(ctx).
		Table("teams").
		Select("leader_id").
		Where("id = ?", teamID).
		Scan(&leaderID).Error
	if err != nil {
		return nil, err
	}

	return leaderID, nil
}

func AddTeamMember(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) error {
	return database.DB.WithContext(ctx).
		Model(&models.Team{Base: models.Base{ID: teamID}}).
		Association("Members").
		Append(&models.User{ID: userID})
}

func RemoveTeamMember(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) error {
	return database.DB.WithContext(ctx).
		Model(&models.Team{Base: models.Base{ID: teamID}}).
		Association("Members").
		Delete(&models.User{ID: userID})
}

func SetTeamLeader(ctx context.Context, teamID uuid.UUID, userID uuid.UUID) error {
	return database.DB.WithContext(ctx).
		Model(&models.Team{}).
		Where("id = ?", teamID).
		Update("leader_id", userID).Error
}
