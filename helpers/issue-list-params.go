package helpers

import (
	"strings"

	"github.com/gin-gonic/gin"
	repo "github.com/jjalbuenacabuyao/velocity/repository"
)

// issueFilterFields are the filter query-param names, mirroring the client's
// ISSUE_FILTER_FIELDS. Each is encoded as `field=in:v1,v2` / `field=not:v1,v2`.
var issueFilterFields = []string{
	"status", "priority", "assignee", "tag",
	"project", "sprint", "startDate", "dueDate", "quarter",
}

var issueSortFields = map[string]bool{
	"manual": true, "created": true, "updated": true, "title": true,
	"status": true, "priority": true, "startDate": true, "dueDate": true,
	"assignee": true, "storyPoints": true,
}

var issueGroupByValues = map[string]bool{
	"none": true, "status": true, "priority": true, "assignee": true,
	"project": true, "sprint": true, "tag": true, "dueDate": true, "startDate": true,
}

// ParseIssueFilters reads the filter query params into repo filter specs. It is
// the server-side mirror of the client's encodeIssueFilters: `in:`/`not:`
// prefixes select the operator (default `is`), values are comma-separated, and
// the `none` / `date:` / `range:` / `quarter:` value tokens pass through
// verbatim for the repo builder to interpret.
func ParseIssueFilters(c *gin.Context) []repo.IssueFilterSpec {
	specs := make([]repo.IssueFilterSpec, 0, len(issueFilterFields))
	for _, field := range issueFilterFields {
		raw := c.Query(field)
		if raw == "" {
			continue
		}

		operator := "is"
		body := raw
		if after, ok := strings.CutPrefix(raw, "in:"); ok  {
			body = after
		} else if strings.HasPrefix(raw, "not:") {
			operator = "isNot"
			body = strings.TrimPrefix(raw, "not:")
		}

		values := dedupeNonEmpty(strings.Split(body, ","))
		if len(values) == 0 {
			continue
		}

		specs = append(specs, repo.IssueFilterSpec{
			Field:    field,
			Operator: operator,
			Values:   values,
		})
	}
	return specs
}

// ParseIssueSort returns a valid (sortField, sortDir), defaulting to the same
// defaults the client uses (created / asc).
func ParseIssueSort(c *gin.Context) (field string, dir string) {
	field = c.Query("sort")
	if !issueSortFields[field] {
		field = "created"
	}
	dir = c.Query("dir")
	if dir != "desc" {
		dir = "asc"
	}
	return field, dir
}

// ParseIssueGroupBy validates the summary groupBy param.
func ParseIssueGroupBy(c *gin.Context) string {
	groupBy := c.Query("groupBy")
	if !issueGroupByValues[groupBy] {
		return "none"
	}
	return groupBy
}

func dedupeNonEmpty(values []string) []string {
	seen := make(map[string]bool, len(values))
	out := make([]string, 0, len(values))
	for _, v := range values {
		if v == "" || seen[v] {
			continue
		}
		seen[v] = true
		out = append(out, v)
	}
	return out
}
