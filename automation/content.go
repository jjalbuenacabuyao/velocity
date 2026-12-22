package automation

import (
	"context"
	"html"
	"regexp"
	"strings"
	"time"
	"uuid"

	"github.com/microcosm-cc/bluemonday"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

// What a token needs to be filled: an issue, a sprint, something that set the
// run off (any trigger but a schedule), a comment, or nothing.
const (
	needsIssue   = "issue"
	needsSprint  = "sprint"
	needsEvent   = "event"
	needsComment = "comment"
	needsNothing = ""
)

// Tokens are the dynamic content a step's text may hold, like {{issue.key}},
// and what each needs.
var Tokens = map[string]string{
	"issue.key":        needsIssue,
	"issue.title":      needsIssue,
	"issue.status":     needsIssue,
	"issue.priority":   needsIssue,
	"issue.assignee":   needsIssue,
	"issue.creator":    needsIssue,
	"issue.dueDate":    needsIssue,
	"sprint.title":     needsSprint,
	"sprint.status":    needsSprint,
	"sprint.startDate": needsSprint,
	"sprint.endDate":   needsSprint,
	"trigger.user":     needsEvent,
	"comment.text":     needsComment,
	"team.name":        needsNothing,
	"automation.name":  needsNothing,
	"today":            needsNothing,
}

// tokenFits says whether a run of the trigger can fill the token.
func tokenFits(needs string, trigger models.TriggerType) bool {
	switch needs {
	case needsIssue:
		return trigger.RunsOn() == models.OnIssue
	case needsSprint:
		return trigger.RunsOn() == models.OnSprint
	case needsEvent:
		return trigger.RunsOn() != models.OnNothing
	case needsComment:
		return trigger == models.TriggerCommentCreated
	}

	return true
}

var tokenPattern = regexp.MustCompile(`\{\{\s*([A-Za-z.]+)\s*\}\}`)

// fill puts the values of the tokens into the text. A token it doesn't know is
// left as it is.
func (r *runner) fill(ctx context.Context, text string) (string, error) {
	values, err := r.values(ctx)
	if err != nil {
		return "", err
	}

	return tokenPattern.ReplaceAllStringFunc(text, func(token string) string {
		name := tokenPattern.FindStringSubmatch(token)[1]
		if value, ok := values[name]; ok {
			return value
		}

		return token
	}), nil
}

func (r *runner) values(ctx context.Context) (map[string]string, error) {
	values := map[string]string{
		"team.name":       r.team.Name,
		"automation.name": r.automation.Name,
		"today":           time.Now().UTC().Format("Jan 2, 2006"),
		"trigger.user":    "",
		"comment.text":    r.comment,
	}
	if r.triggeredBy != nil {
		values["trigger.user"] = r.triggeredBy.FirstName + " " + r.triggeredBy.LastName
	}
	date := func(at *time.Time) string {
		if at == nil {
			return ""
		}

		return at.Format("Jan 2, 2006")
	}
	name := func(table string, id *uuid.UUID) (string, error) {
		if id == nil {
			return "", nil
		}
		found, err := db.Table(table).WhereEq("id", *id).Value[string](ctx, "name")
		if db.IsNotFound(err) {
			return "", nil
		}

		return found, err
	}
	person := func(id *uuid.UUID) (string, error) {
		if id == nil {
			return "", nil
		}
		user, err := model.Query[models.User]().WhereEq("id", *id).First(ctx)
		if db.IsNotFound(err) {
			return "", nil
		}

		return user.FirstName + " " + user.LastName, err
	}

	if sprint := r.sprint; sprint != nil {
		values["sprint.title"] = sprint.Title
		values["sprint.startDate"] = date(sprint.StartDate)
		values["sprint.endDate"] = date(sprint.EndDate)
		var err error
		if values["sprint.status"], err = name("sprint_statuses", sprint.SprintStatusID); err != nil {
			return nil, err
		}
	}
	if r.issue == nil {
		return values, nil
	}

	issue := r.issue
	values["issue.key"] = issue.IssueKey
	values["issue.title"] = issue.Title
	values["issue.dueDate"] = date(issue.DueDate)

	var err error
	if values["issue.status"], err = name("statuses", &issue.StatusID); err != nil {
		return nil, err
	}
	if values["issue.priority"], err = name("priority_levels", issue.PriorityLevelID); err != nil {
		return nil, err
	}
	if values["issue.assignee"], err = person(issue.AssigneeID); err != nil {
		return nil, err
	}
	if values["issue.creator"], err = person(issue.CreatedByID); err != nil {
		return nil, err
	}

	return values, nil
}

// paragraphs turns plain text into the editor's markup, a paragraph a line.
func paragraphs(text string) string {
	var out strings.Builder
	for line := range strings.SplitSeq(strings.TrimSpace(text), "\n") {
		out.WriteString("<p>")
		out.WriteString(html.EscapeString(strings.TrimRight(line, "\r")))
		out.WriteString("</p>")
	}

	return models.SanitizeRichText(out.String())
}

var (
	blockEnd = regexp.MustCompile(`(?i)</(p|div|li|h[1-6]|pre|blockquote)>|<br\s*/?>`)
	strip    = bluemonday.StrictPolicy()
)

// plainText is a comment's text without its markup.
func plainText(markup string) string {
	text := strip.Sanitize(blockEnd.ReplaceAllString(markup, "\n"))

	return strings.TrimSpace(html.UnescapeString(text))
}
