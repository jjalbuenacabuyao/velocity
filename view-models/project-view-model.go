package viewmodels

import "github.com/jjalbuenacabuyao/velocity/models"

type ProjectWithDoneAndIssueCount struct {
	models.Project
	IssueCount     int `json:"issueCount"`
	DoneIssueCount int `json:"doneIssueCount"`
	DonePercentage int `json:"donePercentage"`
}
