package helpers

import (
	"context"
	"log/slog"

	"github.com/google/uuid"
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
	"github.com/jjalbuenacabuyao/velocity/internal/realtime"
	"github.com/jjalbuenacabuyao/velocity/internal/repository"
)

// IssuePublisher pushes issue events to the members who may see the issue.
type IssuePublisher struct {
	workspaceMemberRepo *repository.WorkspaceMemberRepo
	teamMemberRepo      *repository.TeamMemberRepo
	hub                 *realtime.Hub
}

func NewIssuePublisher(
	workspaceMemberRepo *repository.WorkspaceMemberRepo,
	teamMemberRepo *repository.TeamMemberRepo,
	hub *realtime.Hub,
) *IssuePublisher {
	return &IssuePublisher{
		workspaceMemberRepo: workspaceMemberRepo,
		teamMemberRepo:      teamMemberRepo,
		hub:                 hub,
	}
}

// Issue events are delivered only to workspace members who may see the issue,
// by the same rule the REST API enforces (TeamAccess.CanViewIssue): a
// connection the API would answer with a 404 must not receive the issue over
// the socket either. Delivery is best-effort — if the audience can't be
// loaded, the event is dropped and logged rather than broadcast.

// issueRemoved is the id-only payload of issue:deleted, enough for a client to
// drop the issue from its lists without learning anything else about it.
type issueRemoved struct {
	ID          uuid.UUID `json:"id"`
	TeamID      uuid.UUID `json:"teamId"`
	WorkspaceID uuid.UUID `json:"workspaceId"`
}

func newIssueRemoved(issue domain.Issue) issueRemoved {
	return issueRemoved{ID: issue.ID, TeamID: issue.TeamID, WorkspaceID: issue.WorkspaceID}
}

// issueAudience holds who in a workspace can see issues of a set of teams,
// loaded once so a batch of events costs two queries however large it is.
type issueAudience struct {
	adminIDs  []uuid.UUID
	teamRoles map[uuid.UUID]map[uuid.UUID]domain.TeamRole // team id -> user id -> role
}

func (pub *IssuePublisher) loadIssueAudience(ctx context.Context, workspaceID uuid.UUID, issues []domain.Issue) (issueAudience, error) {
	adminIDs, err := pub.workspaceMemberRepo.GetAdminIDs(ctx, workspaceID)
	if err != nil {
		return issueAudience{}, err
	}

	teamIDs := make([]uuid.UUID, 0, len(issues))
	seen := make(map[uuid.UUID]bool, len(issues))
	for _, issue := range issues {
		if !seen[issue.TeamID] {
			seen[issue.TeamID] = true
			teamIDs = append(teamIDs, issue.TeamID)
		}
	}

	members, err := pub.teamMemberRepo.GetTeamUsersInWorkspace(ctx, workspaceID, teamIDs)
	if err != nil {
		return issueAudience{}, err
	}

	teamRoles := make(map[uuid.UUID]map[uuid.UUID]domain.TeamRole, len(teamIDs))
	for _, m := range members {
		if teamRoles[m.TeamID] == nil {
			teamRoles[m.TeamID] = make(map[uuid.UUID]domain.TeamRole)
		}
		teamRoles[m.TeamID][m.UserID] = m.Role
	}

	return issueAudience{adminIDs: adminIDs, teamRoles: teamRoles}, nil
}

// viewers returns the users who can see issue.
func (a issueAudience) viewers(issue domain.Issue) map[uuid.UUID]bool {
	viewers := make(map[uuid.UUID]bool, len(a.adminIDs)+len(a.teamRoles[issue.TeamID]))
	for _, id := range a.adminIDs {
		viewers[id] = true
	}

	for userID, role := range a.teamRoles[issue.TeamID] {
		access := TeamAccess{Role: role, IsMember: true}
		if access.CanViewIssue(issue, userID) {
			viewers[userID] = true
		}
	}

	return viewers
}

func userIDs(set map[uuid.UUID]bool) []uuid.UUID {
	ids := make([]uuid.UUID, 0, len(set))
	for id := range set {
		ids = append(ids, id)
	}
	return ids
}

// PublishIssues sends eventType ("issue:created" or "issue:updated") carrying
// each issue to the members who can see it.
func (pub *IssuePublisher) PublishIssues(ctx context.Context, workspaceID uuid.UUID, eventType string, issues ...domain.Issue) {
	if len(issues) == 0 {
		return
	}

	audience, err := pub.loadIssueAudience(ctx, workspaceID, issues)
	if err != nil {
		slog.Error("realtime: failed to load issue audience", "eventType", eventType, "err", err)
		return
	}

	for _, issue := range issues {
		pub.hub.PublishToUsersInWorkspace(userIDs(audience.viewers(issue)), workspaceID, eventType, issue)
	}
}

// PublishIssueUpdated sends issue:updated for an issue whose team may have
// changed. Members who could see the issue before but not after get an id-only
// issue:deleted for its old team instead, so it leaves their lists rather than
// going stale there.
func (pub *IssuePublisher) PublishIssueUpdated(ctx context.Context, workspaceID uuid.UUID, before, after domain.Issue) {
	audience, err := pub.loadIssueAudience(ctx, workspaceID, []domain.Issue{before, after})
	if err != nil {
		slog.Error("realtime: failed to load issue audience", "eventType", "issue:updated", "err", err)
		return
	}

	afterViewers := audience.viewers(after)
	pub.hub.PublishToUsersInWorkspace(userIDs(afterViewers), workspaceID, "issue:updated", after)

	lost := make(map[uuid.UUID]bool)
	for id := range audience.viewers(before) {
		if !afterViewers[id] {
			lost[id] = true
		}
	}
	pub.hub.PublishToUsersInWorkspace(userIDs(lost), workspaceID, "issue:deleted", newIssueRemoved(before))
}

// PublishIssueDeleted sends an id-only issue:deleted to the members who could
// see the issue.
func (pub *IssuePublisher) PublishIssueDeleted(ctx context.Context, workspaceID uuid.UUID, issue domain.Issue) {
	audience, err := pub.loadIssueAudience(ctx, workspaceID, []domain.Issue{issue})
	if err != nil {
		slog.Error("realtime: failed to load issue audience", "eventType", "issue:deleted", "err", err)
		return
	}

	pub.hub.PublishToUsersInWorkspace(userIDs(audience.viewers(issue)), workspaceID, "issue:deleted", newIssueRemoved(issue))
}

// PublishIssueFeedUpdated nudges the members who can see issue to refetch its
// activity and comments.
func (pub *IssuePublisher) PublishIssueFeedUpdated(ctx context.Context, issue domain.Issue) {
	audience, err := pub.loadIssueAudience(ctx, issue.WorkspaceID, []domain.Issue{issue})
	if err != nil {
		slog.Error("realtime: failed to load issue audience", "eventType", "issue:feed-updated", "err", err)
		return
	}

	pub.hub.PublishToUsersInWorkspace(userIDs(audience.viewers(issue)), issue.WorkspaceID, "issue:feed-updated", map[string]uuid.UUID{"issueId": issue.ID})
}
