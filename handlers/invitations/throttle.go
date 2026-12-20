package invitations

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/rate"
	"go.laravel.com/web"
)

// MaxPerMinute keeps one person from using the app to mail a lot of strangers.
const MaxPerMinute = 20

// Throttle counts emails against the signed-in user's allowance, and refuses
// all of them when they don't all fit. A route throttle would count a request
// that mails many addresses once.
func Throttle(r *web.Request, emails int) error {
	key := "invitations:" + auth.ID(r)
	limit := rate.PerMinute(MaxPerMinute)
	tooMany := web.Errorf(http.StatusTooManyRequests,
		"You can send %d invitation emails a minute. Try again shortly.", MaxPerMinute)

	quota, err := rate.Check(r, key, limit)
	if err != nil {
		return err
	}
	if quota.Remaining < emails {
		return tooMany
	}

	for range emails {
		if _, err := rate.Attempt(r, key, limit); err != nil {
			return err
		}
	}

	return nil
}
