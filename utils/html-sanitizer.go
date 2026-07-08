package utils

import (
	"strings"

	"github.com/microcosm-cc/bluemonday"
)

var p = bluemonday.UGCPolicy()

func Sanitize(html string) string {
  trimmed := strings.TrimSpace(html)
  return p.Sanitize(trimmed)
}