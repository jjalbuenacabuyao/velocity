package viewmodels

import (
	"github.com/jjalbuenacabuyao/velocity/internal/domain"
)

type SprintWithDoneAndIssueCount struct {
	domain.Sprint
	IssueCount     int `json:"issueCount"`
	DoneIssueCount int `json:"doneIssueCount"`
	DonePercentage int `json:"donePercentage"`
}
