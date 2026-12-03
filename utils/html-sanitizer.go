package utils

import (
	"regexp"
	"strings"

	"github.com/microcosm-cc/bluemonday"
)

// The classes the client editor emits. Its rendering is entirely class-driven
// (see Velocity.Client/src/app/_shared/ui-widgets/editor/editor.css), so a
// policy that drops them silently strips the styling off every code block,
// checklist and table.
var richTextClass = regexp.MustCompile(
	`^(editor|code-block|task-list|task-item|editor-table)$`,
)

var richTextChecked = regexp.MustCompile(`^(true|false)$`)

// bluemonday's UGCPolicy refuses "class" outright ("we are not allowing users
// to style their own content") and AllowStandardAttributes permits only
// dir/lang/id/title, so no data-* attribute survives either. richText is the
// same policy with an allowlist of exactly the hooks the editor needs — no
// arbitrary class or data attribute gets through.
var richText = func() *bluemonday.Policy {
	p := bluemonday.UGCPolicy()
	p.AllowAttrs("class").Matching(richTextClass).
		OnElements("div", "pre", "ul", "li", "table")
	p.AllowAttrs("data-checked").Matching(richTextChecked).OnElements("li")
	return p
}()

// SanitizeRichText is Sanitize for content authored in the client editor:
// issue descriptions, comments and pages.
func SanitizeRichText(html string) string {
	trimmed := strings.TrimSpace(html)
	return richText.Sanitize(trimmed)
}
