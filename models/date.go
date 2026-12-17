package models

import "time"

// ParseDate reads a calendar date or a full timestamp as the client sends them.
// No value, or an empty one, is no date; ok is false for anything else.
func ParseDate(value *string) (date *time.Time, ok bool) {
	if value == nil || *value == "" {
		return nil, true
	}

	for _, layout := range []string{time.DateOnly, time.RFC3339} {
		if parsed, err := time.Parse(layout, *value); err == nil {
			parsed = parsed.UTC()

			return &parsed, true
		}
	}

	return nil, false
}
