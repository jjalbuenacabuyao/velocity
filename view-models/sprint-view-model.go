package viewmodels

import "github.com/jjalbuenacabuyao/velocity/models"

type SprintWithDoneAndIssueCount struct {
	models.Sprint
	IssueCount     int `json:"issueCount"`
	DoneIssueCount int `json:"doneIssueCount"`
	DonePercentage int `json:"donePercentage"`
}
