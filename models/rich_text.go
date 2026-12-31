package models

import (
	"regexp"
	"strings"

	"github.com/microcosm-cc/bluemonday"
)

// The classes and data attributes the client's editor writes. Its styling
// hangs off them, so a policy that drops them unstyles code blocks, checklists,
// tables and mentions.
var (
	richTextClass   = regexp.MustCompile(`^(editor|code-block|task-list|task-item|editor-table)$`)
	richTextChecked = regexp.MustCompile(`^(true|false)$`)
	mentionClass    = regexp.MustCompile(`^mention$`)
	mentionedUser   = regexp.MustCompile(`^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`)
)

var richText = func() *bluemonday.Policy {
	policy := bluemonday.UGCPolicy()
	policy.AllowAttrs("class").Matching(richTextClass).OnElements("div", "pre", "ul", "li", "table")
	policy.AllowAttrs("data-checked").Matching(richTextChecked).OnElements("li")
	policy.AllowAttrs("class").Matching(mentionClass).OnElements("bdi")
	policy.AllowAttrs("data-mention").Matching(mentionedUser).OnElements("bdi")

	return policy
}()

func SanitizeRichText(html string) string {
	return richText.Sanitize(strings.TrimSpace(html))
}

// SanitizeDescription cleans a description that both a plain input and the
// editor write. Only markup needs cleaning: escaping plain text would show as
// entities in the plain input.
func SanitizeDescription(text string) string {
	if !strings.Contains(text, "<") {
		return strings.TrimSpace(text)
	}

	return SanitizeRichText(text)
}
