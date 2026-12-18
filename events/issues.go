package events

import "uuid"

type IssueCreated struct {
	WorkspaceID uuid.UUID
	IssueID     uuid.UUID
}

type IssueChanged struct {
	WorkspaceID uuid.UUID
	IssueID     uuid.UUID
	FromTeamID  *uuid.UUID
	// Progress is set when its done percentage changed, which changes the
	// issues above it too.
	Progress        bool
	RelatedIssueIDs []uuid.UUID
}

// IssueDeleted is an issue that is gone. What it was is kept, as it can't be
// looked up now.
type IssueDeleted struct {
	WorkspaceID   uuid.UUID
	IssueID       uuid.UUID
	TeamID        uuid.UUID
	CreatedByID   *uuid.UUID
	ParentIssueID *uuid.UUID
	SubIssueIDs   []uuid.UUID
}

type IssueFeedChanged struct {
	WorkspaceID uuid.UUID
	IssueID     uuid.UUID
}
