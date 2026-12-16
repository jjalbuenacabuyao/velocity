package domain

import (
	"time"

	"github.com/google/uuid"
)

type Issue struct {
	Base
	Title          string     `json:"title"`
	Description    string     `json:"description"`
	IssueKey       string     `gorm:"not null;uniqueIndex:idx_issues_workspace_issue_key" json:"issueKey"`
	StartDate      *time.Time `gorm:"index" json:"startDate"`
	DueDate        *time.Time `gorm:"index" json:"dueDate"`
	StoryPoints    *int       `json:"storyPoints"`
	DonePercentage int        `gorm:"not null;default:0;check:done_percentage >= 0 AND done_percentage <= 100" json:"donePercentage"`
	Order          string     `json:"order"`

	ParentIssueID *uuid.UUID  `gorm:"type:uuid;index:idx_issues_team_parent,priority:2;index:idx_issues_workspace_parent,priority:2" json:"parentIssueId"`
	ParentIssue   *Issue      `gorm:"foreignKey:ParentIssueID;references:ID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`
	SubIssues     []Issue     `gorm:"foreignKey:ParentIssueID" json:"-"`
	SubIssueIDs   []uuid.UUID `gorm:"-" json:"subIssueIds"`

	WorkspaceID uuid.UUID `gorm:"type:uuid;uniqueIndex:idx_issues_workspace_issue_key;index:idx_issues_workspace_parent,priority:1" json:"workspaceId"`
	Workspace   Workspace `gorm:"foreignKey:WorkspaceID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	AssigneeID *uuid.UUID `gorm:"type:uuid;index" json:"assigneeId"`
	Assignee   *User      `gorm:"foreignKey:AssigneeID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"assignee,omitempty"`

	PriorityLevelID *uuid.UUID     `gorm:"type:uuid;index" json:"priorityLevelId"`
	PriorityLevel   *PriorityLevel `gorm:"foreignKey:PriorityLevelID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	ProjectID *uuid.UUID `gorm:"type:uuid;index" json:"projectId"`
	Project   *Project   `gorm:"foreignKey:ProjectID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	SprintID *uuid.UUID `gorm:"type:uuid;index" json:"sprintId"`
	Sprint   *Sprint    `gorm:"foreignKey:SprintID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	StatusID uuid.UUID `gorm:"type:uuid;index" json:"statusId"`
	Status   Status    `gorm:"foreignKey:StatusID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	TeamID uuid.UUID `gorm:"type:uuid;index:idx_issues_team_parent,priority:1" json:"teamId"`
	Team   Team      `gorm:"foreignKey:TeamID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`

	Tags   []Tag       `gorm:"many2many:issue_tag;" json:"-"`
	TagIDs []uuid.UUID `gorm:"-" json:"tagIds"`

	// Self-referential many-to-many via the issue_blocker join table.
	// A row (issue_id, blocked_by_issue_id) means "issue_id is blocked by
	// blocked_by_issue_id". BlockedByIssues reads that row from the blocked
	// side; BlockingIssues reads the same table from the inverse side.
	BlockedByIssues   []Issue     `gorm:"many2many:issue_blocker;joinForeignKey:IssueID;joinReferences:BlockedByIssueID;" json:"-"`
	BlockedByIssueIDs []uuid.UUID `gorm:"-" json:"blockedByIssueIds"`
	BlockingIssues    []Issue     `gorm:"many2many:issue_blocker;joinForeignKey:BlockedByIssueID;joinReferences:IssueID;" json:"-"`
	BlockingIssueIDs  []uuid.UUID `gorm:"-" json:"blockingIssueIds"`
}
