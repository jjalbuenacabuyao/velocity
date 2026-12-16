package viewmodels

import (
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

type ProjectWithDoneAndIssueCount struct {
	domain.Project
	IssueCount     int `json:"issueCount"`
	DoneIssueCount int `json:"doneIssueCount"`
	DonePercentage int `json:"donePercentage"`
}
