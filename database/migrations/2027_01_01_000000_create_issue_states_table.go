package migrations

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/schema"
)

// createIssueStatesTable adds what the reports are worked out from, and fills it
// in as far as the history says. Story points were never in the history, so past
// states take the ones the issue has now.
func createIssueStatesTable(ctx context.Context) error {
	err := schema.Create(ctx, "issue_states", func(table *schema.Blueprint) {
		table.UUID("id").Primary()
		table.ForeignUUID("issue_id").Constrained().CascadeOnDelete()
		table.ForeignUUID("sprint_id").Nullable().Constrained().NullOnDelete()
		table.Integer("status_type")
		table.Integer("story_points").Nullable()
		table.Timestamp("created_at")

		table.Index("issue_id", "created_at")
		table.Index("sprint_id")
	})
	if err != nil {
		return err
	}

	err = schema.Alter(ctx, "sprints", func(table *schema.Blueprint) {
		table.Timestamp("started_at").Nullable()
		table.Timestamp("finished_at").Nullable()
	})
	if err != nil {
		return err
	}

	for _, statement := range []string{fillIssueStates, fillCurrentIssueStates, fillSprintTimes} {
		if _, err := db.Exec(ctx, statement); err != nil {
			return err
		}
	}

	return nil
}

// An activity_field of 2 is ActivityStatus, and 14 is ActivityIssues. An issue
// whose first status isn't known is taken to have begun in the backlog.
const fillIssueStates = `
with status_events as (
	select a.issue_id, a.created_at, s.status_type
	from activities a
	join issues i on i.id = a.issue_id
	join lateral (
		select status_type from statuses
		where workspace_id = i.workspace_id and (
			a.message = 'changed status to ' || name
			or starts_with(a.message, 'changed status to ' || name || ' (automation ')
		)
		order by length(name) desc
		limit 1
	) s on true
	where a.activity_field = 2
), sprint_events as (
	select i.id as issue_id, a.created_at, case when starts_with(a.message, 'added ') then a.sprint_id end as sprint_id
	from activities a
	join issues i on i.id = a.related_issue_id
	where a.activity_field = 14
), moments as (
	select id as issue_id, created_at from issues
	union select issue_id, created_at from status_events
	union select issue_id, created_at from sprint_events
), states as (
	select m.issue_id, m.created_at, i.story_points,
		case
			when status.status_type is not null then status.status_type
			when exists (select 1 from status_events e where e.issue_id = i.id) then 0
			else current_status.status_type
		end as status_type,
		case
			when sprint.issue_id is not null then sprint.sprint_id
			when exists (select 1 from sprint_events e where e.issue_id = i.id) then null
			else i.sprint_id
		end as sprint_id
	from moments m
	join issues i on i.id = m.issue_id
	join statuses current_status on current_status.id = i.status_id
	left join lateral (
		select e.status_type from status_events e
		where e.issue_id = m.issue_id and e.created_at <= m.created_at
		order by e.created_at desc limit 1
	) status on true
	left join lateral (
		select e.issue_id, e.sprint_id from sprint_events e
		where e.issue_id = m.issue_id and e.created_at <= m.created_at
		order by e.created_at desc limit 1
	) sprint on true
), changes as (
	select *,
		row_number() over each_issue as place,
		lag(status_type) over each_issue as last_status_type,
		lag(sprint_id) over each_issue as last_sprint_id
	from states
	window each_issue as (partition by issue_id order by created_at)
)
insert into issue_states (id, issue_id, sprint_id, status_type, story_points, created_at)
select gen_random_uuid(), issue_id, sprint_id, status_type, story_points, created_at
from changes
where place = 1 or status_type <> last_status_type or sprint_id is distinct from last_sprint_id`

// A status that was renamed since isn't recognised above, so an issue may have
// ended up in another state than the one it is in.
const fillCurrentIssueStates = `
insert into issue_states (id, issue_id, sprint_id, status_type, story_points, created_at)
select gen_random_uuid(), i.id, i.sprint_id, statuses.status_type, i.story_points,
	greatest(i.updated_at, last.created_at + interval '1 microsecond')
from issues i
join statuses on statuses.id = i.status_id
join lateral (
	select * from issue_states where issue_id = i.id order by created_at desc limit 1
) last on true
where statuses.status_type <> last.status_type or i.sprint_id is distinct from last.sprint_id`

// Finishing a sprint moved its unfinished issues out just before its status
// changed, so it is taken to have ended a little earlier, with them still in it.
// A sprint status type of 2 is SprintActive, and 3 is SprintDone.
const fillSprintTimes = `
with entered as (
	select a.sprint_id, s.sprint_status_type, min(a.created_at) as first_at, max(a.created_at) as last_at
	from activities a
	join sprints on sprints.id = a.sprint_id
	join sprint_statuses s on s.workspace_id = sprints.workspace_id and a.message = 'changed status to ' || s.name
	where a.activity_field = 2
	group by a.sprint_id, s.sprint_status_type
), times as (
	select sprints.id, s.sprint_status_type,
		coalesce(active.first_at, sprints.start_date, sprints.created_at) as started_at,
		coalesce(done.last_at - interval '5 seconds', sprints.updated_at) as finished_at
	from sprints
	join sprint_statuses s on s.id = sprints.sprint_status_id
	left join entered active on active.sprint_id = sprints.id and active.sprint_status_type = 2
	left join entered done on done.sprint_id = sprints.id and done.sprint_status_type = 3
	where s.sprint_status_type in (2, 3)
)
update sprints set
	started_at = times.started_at,
	finished_at = case when times.sprint_status_type = 3 then greatest(times.finished_at, times.started_at) end
from times
where sprints.id = times.id`
