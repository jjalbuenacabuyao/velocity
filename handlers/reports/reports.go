package reports

import (
	"net/http"
	"slices"
	"strconv"
	"time"

	"go.laravel.com/web"

	"app/handlers/access"
	"app/policies"
)

// Spans are how many weeks a team's report may cover.
var spans = []int{4, 12, 26, 52}

func Team(r *web.Request) *web.Response {
	_, team, err := access.Team(r, policies.ViewReports)
	if err != nil {
		return web.Fail(err)
	}

	zone, err := timeZone(r)
	if err != nil {
		return web.Fail(err)
	}
	weeks, err := strconv.Atoi(r.URL.Query().Get("weeks"))
	if err != nil || !slices.Contains(spans, weeks) {
		return web.Fail(web.Errorf(http.StatusBadRequest, "Invalid number of weeks"))
	}

	report, err := team.Report(r, weeks, zone)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(report)
}

func Sprint(r *web.Request) *web.Response {
	_, sprint, err := access.Sprint(r, policies.ViewReports)
	if err != nil {
		return web.Fail(err)
	}

	zone, err := timeZone(r)
	if err != nil {
		return web.Fail(err)
	}

	report, err := sprint.Report(r, zone)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(report)
}

// timeZone is where the reader is, which says when a day begins.
func timeZone(r *web.Request) (*time.Location, error) {
	name := r.URL.Query().Get("timeZone")
	zone, err := time.LoadLocation(name)
	if err != nil || name == "Local" {
		return nil, web.Errorf(http.StatusBadRequest, "Invalid time zone")
	}

	return zone, nil
}
