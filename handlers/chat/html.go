package chat

import (
	"context"
	"regexp"
	"slices"
	"strings"
	"uuid"

	"github.com/microcosm-cc/bluemonday"
	"go.laravel.com/db"
)

// formatting is all a reply may keep. The model reads what other people wrote,
// so it gets no links or images of its own: either could send data elsewhere.
var formatting = bluemonday.NewPolicy().
	AllowElements("p", "br", "ul", "ol", "li", "strong", "em", "b", "i", "code")

var issueKey = regexp.MustCompile(`[\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)*-\d+`)

// angles keeps text such as "<input>" from being read as markup when the model
// repeats it in a reply.
var angles = strings.NewReplacer("&", "&amp;", "<", "&lt;", ">", "&gt;")

// render makes the model's reply safe to show, and links the issue keys in it.
func (t toolbox) render(ctx context.Context, reply string) (string, error) {
	reply = strings.TrimSpace(strings.TrimSuffix(strings.TrimPrefix(reply, "```html"), "```"))
	markup := formatting.Sanitize(reply)
	if !strings.Contains(markup, "<p>") && !strings.Contains(markup, "<ul>") && !strings.Contains(markup, "<ol>") {
		markup = strings.ReplaceAll(markup, "\n", "<br>")
	}

	links, err := t.issueLinks(ctx, issueKey.FindAllString(markup, -1))
	if err != nil {
		return "", err
	}

	return issueKey.ReplaceAllStringFunc(markup, func(key string) string {
		if path, ok := links[strings.ToUpper(key)]; ok {
			return `<a href="` + path + `">` + key + `</a>`
		}

		return key
	}), nil
}

// issueLinks finds the pages of the keys that name issues the user may see.
func (t toolbox) issueLinks(ctx context.Context, keys []string) (map[string]string, error) {
	links := map[string]string{}
	if len(keys) == 0 {
		return links, nil
	}
	for i := range keys {
		keys[i] = strings.ToUpper(keys[i])
	}
	slices.Sort(keys)

	issues, err := t.visibility.Scope(db.Table("issues").
		WhereEq("issues.workspace_id", t.workspace.ID).
		WhereRaw("upper(issues.issue_key) in (?)", db.In(slices.Compact(keys)))).
		Select("issues.id", "issues.team_id", "issues.issue_key").
		Get[struct {
		ID       uuid.UUID
		TeamID   uuid.UUID
		IssueKey string
	}](ctx)
	if err != nil {
		return nil, err
	}

	for _, issue := range issues {
		links[strings.ToUpper(issue.IssueKey)] = "/workspaces/" + t.workspace.ID.String() +
			"/teams/" + issue.TeamID.String() + "/issues/" + issue.ID.String()
	}

	return links, nil
}
