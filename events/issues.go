package events

import "uuid"

// What happens to an issue, for the listeners that tell the browsers with its
// workspace open. Each says which workspace it is in, so that a listener can
// stop at once when no browser has it open.

// IssueCreated is a new issue.
type IssueCreated struct {
	WorkspaceID uuid.UUID
	IssueID     uuid.UUID
}

// IssueChanged is an issue whose fields or links changed, which also added to
// its history.
type IssueChanged struct {
	WorkspaceID uuid.UUID
	IssueID     uuid.UUID
	// FromTeamID is the team the issue was in, when it has moved to another.
	FromTeamID *uuid.UUID
	// Progress is set when its done percentage changed, which changes the
	// issues above it too.
	Progress bool
	// RelatedIssueIDs are the issues that its links changed on their side too.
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
	// SubIssueIDs are the issues that had it as their parent, and have none now.
	SubIssueIDs []uuid.UUID
}

// IssueFeedChanged is an issue whose comments, files or history changed.
type IssueFeedChanged struct {
	WorkspaceID uuid.UUID
	IssueID     uuid.UUID
}
