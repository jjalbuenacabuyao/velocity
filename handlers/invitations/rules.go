package invitations

import "go.laravel.com/validation/rule"

// Addresses checks the list of addresses to invite, and each one in it. The
// browser applies the same rules in email-list-validator.ts.
func Addresses(emails *[]string) rule.FieldRules {
	return rule.Field(emails,
		rule.Required.Message("Enter at least one email address"),
		rule.Max(MaxPerMinute).Message("You can invite up to :max people at once"),
		rule.Each(
			rule.Required.Message("Enter an email address"),
			rule.Email.Message("Not a valid email address"),
			// Email alone accepts a domain without a dot, such as jane@localhost.
			rule.Regex(`@[^@]+\.[^@]+$`).Message("Not a valid email address"),
			rule.Distinct.Message("Listed more than once"),
		),
	)
}
