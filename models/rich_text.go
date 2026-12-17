package models

import (
	"regexp"
	"strings"

	"github.com/microcosm-cc/bluemonday"
)

// The classes and data attribute the client's editor writes. Its styling
// hangs off them, so a policy that drops them unstyles code blocks, checklists
// and tables.
var (
	richTextClass   = regexp.MustCompile(`^(editor|code-block|task-list|task-item|editor-table)$`)
	richTextChecked = regexp.MustCompile(`^(true|false)$`)
)

var richText = func() *bluemonday.Policy {
	policy := bluemonday.UGCPolicy()
	policy.AllowAttrs("class").Matching(richTextClass).OnElements("div", "pre", "ul", "li", "table")
	policy.AllowAttrs("data-checked").Matching(richTextChecked).OnElements("li")

	return policy
}()

// SanitizeRichText cleans HTML that came from the editor, such as an issue's
// description or a comment. Always use it before storing any.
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
