# Recurring scrum tasks

Status: approved on 2026-12-31. Items marked **(my call)** were proposed here
rather than discussed first.

## Why

Daily standups and weekly meetings have to be added to a scrumsheet one by one,
every time, which is tedious. Set one up once, and it should appear on its days
from then on with nothing more to do.

## Goals

- Add a task once and have it repeat: every weekday, weekly on its day, or on
  chosen days every 1, 2, 3… weeks. It ends never, or on a date.
- A repeated task ticks itself Done once its time has passed.
- One day can differ from the rest: its own notes, issues, time, or not there.
- Changing or deleting one asks "Only this one" or "This and later ones".
- What is in the past stays as it was, because the sheet is a record.

## Not included

- Adding a task to other people's sheets. Each person adds their own, once.
- Monthly and yearly repeats, reminders, and skipping holidays by itself.
- Any change to tasks that don't repeat. Those are still ticked by hand.

This has failed if a standup silently stops appearing, if changing a future one
rewrites the past, or if notes disappear.

## Approaches

1. **Save the rule, and work out the days when a sheet is opened. Chosen.** It
   has no horizon and needs no background job. Days that nobody has touched
   aren't saved tasks, so changing one needs new code.
2. **Save every day ahead as a normal task.** Editing would work as it does now,
   but only so far ahead, and a job would have to keep adding more.
3. **FullCalendar's repeat plugin alone.** It only draws the repeats, so a day
   couldn't have its own notes or be unticked.

## How it behaves

### The form

    Friday, Jan 1    9:00 AM - 9:15 AM
    [ ] All day
    Repeats: [ Every weekday         v ]
               Doesn't repeat
               Every weekday (Mon to Fri)
               Weekly on Friday
               Custom: weekday buttons, every [1] weeks
    Ends:    [ Never                 v ]    or a date

- "Ends" shows only for a task that repeats.
- If the chosen date isn't a day the task repeats on, the date moves to the first
  one that is. **(my call)**
- An existing task can be made to repeat. It becomes the first day, and keeps its
  notes, issues and Done. **(my call)**
- All-day tasks can repeat too. **(my call)**
- While adding, the calendar previews only the first day. **(my call)**

### Done

- A repeated task counts as done once it is over. The owner can untick a day they
  missed, or delete it.
- Adding notes to a future day doesn't stop that day from ticking itself later.
- The server works this out when the sheet loads, so a page left open shows the
  tick at its next refresh. **(my call)**

### Changing one

- Saving a change, or dragging, asks "Only this one" or "This and later ones".
  Cancelling a drag puts the task back.
- Ticking or unticking Done never asks. It is always that day alone.
  **(my call)**
- Changing "Repeats" or "Ends" doesn't ask either. It always applies to this and
  later ones. "Doesn't repeat" keeps this day and stops the repeats after it.
  **(my call)**
- Dragging to another day offers "This and later ones" only if the task repeats
  on a single weekday, which then changes. **(my call)**
- **Later days that were already changed on their own stay as they are**, at
  their old time if the rest move, and also if the repeats stop. No notes are
  lost, and an odd one out is easy to see and fix. Days that were deleted stay
  deleted. **(my call)**

### Deleting one

- "Only this one" removes that day for good.
- "This and later ones" also removes later days that were changed on their own,
  notes included. The confirmation says so. **(my call)**

### Other people's sheets

The same rules as now: who may read a sheet doesn't change, only its owner may
change it, and linked issues the reader can't see are left out. The details say,
for example, "Repeats every weekday".

## How it is built

### Data: one migration

- `scrum_series`: the rule. Workspace and user (both cascade on delete), title,
  description, color, free or busy, all day, first date, start time, length in
  minutes, time zone, weekdays, weeks between, and an optional last date.
- `issue_scrum_series`: the issues each day starts out with.
- `scrum_series_skips`: `series_id` and `date`, the dates the rule leaves out.
- `scrum_tasks` gets `series_id` and `occurs_on`, both nullable, for a day that
  was saved on its own. `is_done` becomes nullable: null means "done once over",
  and only a day of a series uses it.

Saving one day adds its date to the skips and creates an ordinary task, in one
transaction that locks the workspace, so two tabs can't save the same day twice.
Deleting that task later leaves the skip, so the day doesn't come back.

"This and later ones" ends the rule the day before and starts a new one, which
takes over the later skips and the later saved days. If the task moves to another
weekday, so do the dates of both, so that no day comes back or shows twice. From
the very first day, it changes the rule in place.

### Server

- `scrumsheets.Show` adds the days worked out from the rules to the saved tasks.
  Each has the ID `{series}:{date}`, and carries its series and rule.
- Rules have no end, so `Show` must refuse a period longer than 100 days. Today
  it accepts any length.
- `POST scrum-series` adds one. `PATCH` and `DELETE` on
  `scrum-series/{series}/days/{date}` change or remove one day, saved or not, and
  on `scrum-series/{series}/from/{date}` that day and later ones.
  `scrum-tasks/{scrumTask}` stays as it is.
- `access.ScrumSeries` finds only the user's own, as `access.ScrumTask` does.

### Time zones

- The rule keeps the time of day and the browser's time zone, so 9:00 stays 9:00
  when clocks change. Someone in another zone sees it at their own local time.
- An edit that leaves the time alone keeps the rule's zone. One that changes the
  time takes the browser's.
- The server embeds Go's time zone data (`time/tzdata`), so it doesn't depend on
  the machine it runs on.

### Client

- The repeat fields join the task form. The question is a small dialog shared by
  saving, dragging and deleting.
- A change to one day shows at once, as now. A change to later ones refetches the
  sheet.

### Also

Update the in-app docs, the README and AGENTS.md. No new automated tests, as the
project asks; it gets checked in a browser, including a zone whose clocks change.

## Left to the builder

Exact wording and layout, how weekdays are stored, and the largest number of
weeks between repeats.
